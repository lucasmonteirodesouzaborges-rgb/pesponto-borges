// Leitura de peça escaneada: separa a peça do fundo e devolve o contorno em mm.
// Trabalha com {width, height, data: RGBA} (igual ao ImageData do navegador).
import { area, dist, girarPts, anguloEndireitar } from './geom.js';

// ---------- resolução gravada no arquivo (DPI) ----------
export function lerDPI(buf) {
  const b = new Uint8Array(buf);
  // PNG: bloco pHYs (pixels por metro)
  if (b[0] === 0x89 && b[1] === 0x50) {
    let i = 8;
    while (i < b.length - 12) {
      const len = (b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3];
      const tipo = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
      if (tipo === 'pHYs') {
        const ppx = ((b[i + 8] << 24) | (b[i + 9] << 16) | (b[i + 10] << 8) | b[i + 11]) >>> 0;
        const ppy = ((b[i + 12] << 24) | (b[i + 13] << 16) | (b[i + 14] << 8) | b[i + 15]) >>> 0;
        if (b[i + 16] === 1 && ppx > 0) return { x: ppx * 0.0254, y: ppy * 0.0254, fonte: 'PNG' };
        return null;
      }
      if (tipo === 'IDAT') return null;
      i += 12 + len;
    }
    return null;
  }
  // JPEG: JFIF (APP0) ou EXIF (APP1)
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 4 && b[i] === 0xff) {
      const m = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
      if (m === 0xe0 && String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]) === 'JFIF') {
        const un = b[i + 11], dx = (b[i + 12] << 8) | b[i + 13], dy = (b[i + 14] << 8) | b[i + 15];
        if (un === 1 && dx > 1) return { x: dx, y: dy, fonte: 'JPEG' };
        if (un === 2 && dx > 1) return { x: dx * 2.54, y: dy * 2.54, fonte: 'JPEG' };
      }
      if (m === 0xe1 && String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]) === 'Exif') {
        const r = exifDPI(b, i + 10);
        if (r) return r;
      }
      if (m === 0xda) break;
      i += 2 + len;
    }
  }
  return null;
}

function exifDPI(b, t) {
  const le = b[t] === 0x49;
  const u16 = (o) => (le ? b[t + o] | (b[t + o + 1] << 8) : (b[t + o] << 8) | b[t + o + 1]);
  const u32 = (o) => (le ? (b[t + o] | (b[t + o + 1] << 8) | (b[t + o + 2] << 16) | (b[t + o + 3] << 24)) >>> 0 : ((b[t + o] << 24) | (b[t + o + 1] << 16) | (b[t + o + 2] << 8) | b[t + o + 3]) >>> 0);
  const ifd = u32(4), n = u16(ifd);
  let xr = null, unit = 2;
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12, tag = u16(e);
    if (tag === 0x011a) { const off = u32(e + 8); xr = u32(off) / (u32(off + 4) || 1); }
    if (tag === 0x0128) unit = u16(e + 8);
  }
  if (!xr || xr <= 72) return null;
  const dpi = unit === 3 ? xr * 2.54 : xr;
  return { x: dpi, y: dpi, fonte: 'EXIF' };
}

// O scanner grava a imagem com "gama" (sRGB): o pixel meio peça/meio fundo não fica na cor do meio.
// Volta para luz linear para que o valor do pixel diga quanto dele é peça (borda certa a ~0,01 mm).
const LIN = new Float32Array(256).map((_, v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
function campoLinear(data, fc, pc) {
  const f = fc.map((c) => LIN[Math.round(c)]), v = pc.map((c, k) => LIN[Math.round(c)] - f[k]);
  const vv = v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1e-9;
  return (p) => { const i = 4 * p; return ((LIN[data[i]] - f[0]) * v[0] + (LIN[data[i + 1]] - f[1]) * v[1] + (LIN[data[i + 2]] - f[2]) * v[2]) / vv; };
}

// ---------- separação peça x fundo ----------
// Mede o quanto cada pixel difere da cor do fundo (amostrada na borda da imagem).
export function mapaDiferenca(img) {
  const { width: W, height: H, data } = img;
  const amostra = [];
  const passo = Math.max(1, Math.floor((W + H) / 400));
  for (let x = 0; x < W; x += passo) { amostra.push(4 * x, 4 * ((H - 1) * W + x)); }
  for (let y = 0; y < H; y += passo) { amostra.push(4 * (y * W), 4 * (y * W + W - 1)); }
  const med = (c) => { const v = amostra.map((i) => data[i + c]).sort((a, b) => a - b); return v[v.length >> 1]; };
  const fundo = [med(0), med(1), med(2)];
  const d = new Float32Array(W * H);
  for (let p = 0, i = 0; p < W * H; p++, i += 4) {
    const r = data[i] - fundo[0], g = data[i + 1] - fundo[1], bb = data[i + 2] - fundo[2];
    d[p] = Math.sqrt(r * r + g * g + bb * bb);
  }
  return { d, fundo, claro: fundo[0] + fundo[1] + fundo[2] > 382 };
}

// Limiar automático (Otsu) sobre a diferença
export function limiarOtsu(d) {
  const hist = new Float64Array(256);
  let max = 1;
  for (let i = 0; i < d.length; i++) if (d[i] > max) max = d[i];
  const k = 255 / max;
  for (let i = 0; i < d.length; i++) hist[Math.min(255, (d[i] * k) | 0)]++;
  let tot = d.length, soma = 0;
  for (let i = 0; i < 256; i++) soma += i * hist[i];
  let sB = 0, wB = 0, melhor = 0, lim = 0;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue;
    const wF = tot - wB; if (!wF) break;
    sB += i * hist[i];
    const mB = sB / wB, mF = (soma - sB) / wF;
    const v = wB * wF * (mB - mF) ** 2;
    if (v > melhor) { melhor = v; lim = i; }
  }
  return (lim + 0.5) / k;
}

// Componentes ligados (peças separadas). Devolve rótulos e lista ordenada por tamanho.
export function componentes(mask, W, H) {
  const lab = new Int32Array(W * H);
  const comps = [];
  const pilha = new Int32Array(W * H);
  let n = 0;
  for (let s = 0; s < W * H; s++) {
    if (!mask[s] || lab[s]) continue;
    n++;
    let top = 0, cont = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
    pilha[top++] = s; lab[s] = n;
    while (top) {
      const p = pilha[--top]; cont++;
      const x = p % W, y = (p / W) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && mask[p - 1] && !lab[p - 1]) { lab[p - 1] = n; pilha[top++] = p - 1; }
      if (x < W - 1 && mask[p + 1] && !lab[p + 1]) { lab[p + 1] = n; pilha[top++] = p + 1; }
      if (y > 0 && mask[p - W] && !lab[p - W]) { lab[p - W] = n; pilha[top++] = p - W; }
      if (y < H - 1 && mask[p + W] && !lab[p + W]) { lab[p + W] = n; pilha[top++] = p + W; }
    }
    comps.push({ id: n, px: cont, x0, y0, x1, y1, tocaBorda: x0 === 0 || y0 === 0 || x1 === W - 1 || y1 === H - 1 });
  }
  comps.sort((a, b) => b.px - a.px);
  return { lab, comps };
}

// Contorno externo com precisão abaixo do pixel.
// Sem "campo": borra levemente a máscara e segue a linha de 50%.
// Com "campo(p)" (0 = fundo, 1 = peça, valor contínuo da cor do pixel): na faixa da borda usa a cor de verdade,
// e a linha de 50% cai onde o pixel é metade peça, metade fundo (a borda real, sem o arredondamento da máscara).
export function contornoSubpixel(lab, id, W, H, comp, campo = null) {
  const pad = 3;
  const x0 = Math.max(0, comp.x0 - pad), y0 = Math.max(0, comp.y0 - pad);
  const x1 = Math.min(W - 1, comp.x1 + pad), y1 = Math.min(H - 1, comp.y1 + pad);
  const w = x1 - x0 + 3, h = y1 - y0 + 3; // +1 de moldura vazia de cada lado
  // máscara do componente, com furos internos preenchidos (só interessa a borda de fora)
  const m = new Float32Array(w * h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (lab[y * W + x] === id) m[(y - y0 + 1) * w + (x - x0 + 1)] = 1;
  const fora = new Uint8Array(w * h), pilha = [0];
  fora[0] = 1;
  while (pilha.length) {
    const p = pilha.pop(), x = p % w, y = (p / w) | 0;
    const viz = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
    for (const q of viz) if (q >= 0 && !fora[q] && m[q] < 0.5) { fora[q] = 1; pilha.push(q); }
  }
  for (let i = 0; i < w * h; i++) if (!fora[i]) m[i] = 1;
  if (campo) {
    // faixa de 2 pixels em volta da borda: troca o 0/1 da máscara pela cor real do pixel
    const R = 2, g = new Float32Array(m);
    for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) {
      const i = y * w + x;
      let borda = false;
      for (let dy = -R; dy <= R && !borda; dy++) for (let dx = -R; dx <= R; dx++) if (m[i + dy * w + dx] !== m[i]) { borda = true; break; }
      if (!borda) continue;
      const X = x + x0 - 1, Y = y + y0 - 1;
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      g[i] = Math.max(0, Math.min(1, campo(Y * W + X)));
    }
    m.set(g);
  }
  // borrão leve (3x3) para a borda ficar suave e com posição entre pixels
  const f = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    f[i] = (4 * m[i] + 2 * (m[i - 1] + m[i + 1] + m[i - w] + m[i + w]) + m[i - w - 1] + m[i - w + 1] + m[i + w - 1] + m[i + w + 1]) / 16;
  }
  const pts = marchingSquares(f, w, h, 0.5);
  // de volta para coordenadas da imagem (centro do pixel)
  return pts.map(([x, y]) => [x + x0 - 1, y + y0 - 1]);
}

// Segue uma linha de nível fechada (a maior) com interpolação linear
function marchingSquares(f, w, h, iso) {
  const val = (x, y) => f[y * w + x];
  const cel = (x, y) => (val(x, y) > iso ? 8 : 0) | (val(x + 1, y) > iso ? 4 : 0) | (val(x + 1, y + 1) > iso ? 2 : 0) | (val(x, y + 1) > iso ? 1 : 0);
  const lerp = (a, b) => (iso - a) / (b - a);
  // pontos nas arestas: 0=topo,1=direita,2=baixo,3=esquerda
  const ponto = (x, y, e) => {
    if (e === 0) return [x + lerp(val(x, y), val(x + 1, y)), y];
    if (e === 1) return [x + 1, y + lerp(val(x + 1, y), val(x + 1, y + 1))];
    if (e === 2) return [x + lerp(val(x, y + 1), val(x + 1, y + 1)), y + 1];
    return [x, y + lerp(val(x, y), val(x, y + 1))];
  };
  // saída por aresta conforme a entrada, para cada caso (sentido único)
  const sai = (c, ent, x, y) => {
    const t = { 1: [3, 2], 2: [2, 1], 3: [3, 1], 4: [1, 0], 6: [2, 0], 7: [3, 0], 8: [0, 3], 9: [0, 2], 11: [0, 1], 12: [1, 3], 13: [1, 2], 14: [2, 3] };
    if (c === 5 || c === 10) {
      const centro = (val(x, y) + val(x + 1, y) + val(x, y + 1) + val(x + 1, y + 1)) / 4 > iso;
      const par = c === 5 ? (centro ? { 3: 0, 0: 3, 1: 2, 2: 1 } : { 3: 2, 2: 3, 1: 0, 0: 1 }) : (centro ? { 0: 1, 1: 0, 2: 3, 3: 2 } : { 0: 3, 3: 0, 2: 1, 1: 2 });
      return par[ent];
    }
    const [a, b] = t[c];
    return ent === a ? b : a;
  };
  // começa na primeira célula de borda encontrada (de cima para baixo) - é a borda externa
  let sx = -1, sy = -1;
  for (let y = 0; y < h - 1 && sx < 0; y++) for (let x = 0; x < w - 1; x++) { const c = cel(x, y); if (c !== 0 && c !== 15) { sx = x; sy = y; break; } }
  if (sx < 0) return [];
  const pts = [];
  let x = sx, y = sy, c = cel(x, y);
  const t0 = { 1: 3, 2: 2, 3: 3, 4: 1, 6: 2, 7: 3, 8: 0, 9: 0, 11: 0, 12: 1, 13: 1, 14: 2, 5: 3, 10: 0 };
  let ent = t0[c];
  const viz = { 0: [0, -1, 2], 1: [1, 0, 3], 2: [0, 1, 0], 3: [-1, 0, 1] };
  for (let guard = 0; guard < w * h * 2; guard++) {
    c = cel(x, y);
    const s = sai(c, ent, x, y);
    pts.push(ponto(x, y, s));
    const [dx, dy, e2] = viz[s];
    x += dx; y += dy; ent = e2;
    if (x === sx && y === sy) break;
    if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) break;
  }
  return pts;
}

// Simplificação (Ramer-Douglas-Peucker) para contorno fechado
export function simplificar(pts, tol) {
  if (pts.length < 4) return pts;
  const rdp = (a, b) => {
    let dm = 0, im = -1;
    const [x1, y1] = pts[a], [x2, y2] = pts[b];
    const L = Math.hypot(x2 - x1, y2 - y1) || 1e-9;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((x2 - x1) * (y1 - pts[i][1]) - (x1 - pts[i][0]) * (y2 - y1)) / L;
      if (d > dm) { dm = d; im = i; }
    }
    if (dm > tol) return [...rdp(a, im).slice(0, -1), ...rdp(im, b)];
    return [pts[a], pts[b]];
  };
  // divide em dois pelo ponto mais distante do primeiro
  let far = 0, dfar = 0;
  pts.forEach((p, i) => { const d = dist(p, pts[0]); if (d > dfar) { dfar = d; far = i; } });
  const anel = pts.concat([pts[0]]);
  const n = anel.length - 1;
  const r1 = (() => { const sub = anel.slice(0, far + 1); return rdpLista(sub, tol); })();
  const r2 = rdpLista(anel.slice(far, n + 1), tol);
  return [...r1.slice(0, -1), ...r2.slice(0, -1)];
  function rdpLista(lista, t) {
    const old = pts; pts = lista; const r = rdp(0, lista.length - 1); pts = old; return r;
  }
}

// Abertura morfológica (tira fiapos, linhas de costura e sujeira finas)
function abrir(mask, W, H, r) {
  let a = mask;
  for (let k = 0; k < r; k++) {
    const e = new Uint8Array(W * H);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; e[i] = a[i] & a[i - 1] & a[i + 1] & a[i - W] & a[i + W]; }
    a = e;
  }
  for (let k = 0; k < r; k++) {
    const d = new Uint8Array(W * H);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; d[i] = a[i] | a[i - 1] | a[i + 1] | a[i - W] | a[i + W]; }
    a = d;
  }
  return a;
}

const sat = (data, i) => Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
function mediana(arr) { const v = arr.slice().sort((a, b) => a - b); return v[v.length >> 1] ?? 0; }

// Escolhe a peça: pelo toque do usuário ou pela mancha colorida maior (cartão, couro colorido)
function semente(img, escolher) {
  const { width: W, height: H, data } = img;
  const S = new Float32Array(W * H);
  for (let p = 0, i = 0; p < W * H; p++, i += 4) S[p] = sat(data, i);
  const T = Math.max(25, limiarOtsu(S));
  const m = new Uint8Array(W * H);
  for (let i = 0; i < S.length; i++) m[i] = S[i] > T ? 1 : 0;
  const op = abrir(m, W, H, 2);
  const { lab, comps } = componentes(op, W, H);
  if (escolher) {
    const id = lab[escolher[1] * W + escolher[0]];
    if (id) return { lab, comp: comps.find((c) => c.id === id) };
    return { ponto: escolher };
  }
  const grandes = comps.filter((c) => c.px > W * H * 0.004 && !c.tocaBorda);
  return grandes.length ? { lab, comp: grandes[0] } : null;
}

// Separa peça x fundo pela cor das duas: 0 = cor do fundo em volta, 1 = cor da peça. Borda = 0,5.
function mascaraPorCor(img, sem, raio = 40) {
  const { width: W, height: H, data } = img;
  let x0, y0, x1, y1;
  const pecaPx = [[], [], []], fundoPx = [[], [], []];
  if (sem.comp) {
    ({ x0, y0, x1, y1 } = sem.comp);
    const passo = Math.max(1, Math.floor(Math.sqrt(sem.comp.px / 4000)));
    for (let y = y0; y <= y1; y += passo) for (let x = x0; x <= x1; x += passo) {
      if (sem.lab[y * W + x] === sem.comp.id) { const i = 4 * (y * W + x); pecaPx[0].push(data[i]); pecaPx[1].push(data[i + 1]); pecaPx[2].push(data[i + 2]); }
    }
  } else {
    const [cx, cy] = sem.ponto; x0 = x1 = cx; y0 = y1 = cy;
    for (let y = cy - 6; y <= cy + 6; y++) for (let x = cx - 6; x <= cx + 6; x++) { const i = 4 * (y * W + x); pecaPx[0].push(data[i]); pecaPx[1].push(data[i + 1]); pecaPx[2].push(data[i + 2]); }
  }
  const bx0 = Math.max(0, x0 - raio), by0 = Math.max(0, y0 - raio), bx1 = Math.min(W - 1, x1 + raio), by1 = Math.min(H - 1, y1 + raio);
  // fundo: anel em volta da caixa da peça
  for (let y = by0; y <= by1; y += 2) for (let x = bx0; x <= bx1; x += 2) {
    const dentro = x >= x0 - 4 && x <= x1 + 4 && y >= y0 - 4 && y <= y1 + 4;
    if (dentro && sem.comp) continue;
    if (sem.comp && sem.lab[y * W + x] === sem.comp.id) continue;
    const i = 4 * (y * W + x); fundoPx[0].push(data[i]); fundoPx[1].push(data[i + 1]); fundoPx[2].push(data[i + 2]);
  }
  const pc = pecaPx.map(mediana), fc = fundoPx.map(mediana);
  const v = [pc[0] - fc[0], pc[1] - fc[1], pc[2] - fc[2]], vv = v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1;
  const sPeca = Math.max(pc[0], pc[1], pc[2]) - Math.min(pc[0], pc[1], pc[2]);
  const mask = new Uint8Array(W * H);
  // sem limite de caixa quando foi escolhida por toque (a peça pode ser maior que a amostra)
  const lx0 = sem.comp ? bx0 : 0, ly0 = sem.comp ? by0 : 0, lx1 = sem.comp ? bx1 : W - 1, ly1 = sem.comp ? by1 : H - 1;
  for (let y = ly0; y <= ly1; y++) for (let x = lx0; x <= lx1; x++) {
    const p = y * W + x, i = 4 * p;
    const t = ((data[i] - fc[0]) * v[0] + (data[i + 1] - fc[1]) * v[1] + (data[i + 2] - fc[2]) * v[2]) / vv;
    // peça colorida: exige um pouco de cor também (linha branca e régua prateada ficam de fora)
    const okCor = sPeca < 30 || sat(data, i) > sPeca * 0.35;
    mask[p] = t > 0.5 && okCor ? 1 : 0;
  }
  // valor contínuo de cada pixel entre a cor do fundo (0) e a da peça (1), para achar a borda entre pixels
  return { mask: abrir(mask, W, H, 2), corPeca: pc, corFundo: fc, campo: campoLinear(data, fc, pc) };
}

// Fluxo completo: imagem -> contorno da peça em mm (Y para cima), opcionalmente espelhado
// Suaviza a borda (fiapo do cartão, serrilhado do corte): média gaussiana ao longo do contorno
export function suavizar(pts, sigmaMm) {
  if (!sigmaMm || pts.length < 10) return pts;
  const passo = 0.1, anel = pts.concat([pts[0]]);
  const seg = [];
  let L = 0;
  for (let i = 1; i < anel.length; i++) { const d = dist(anel[i - 1], anel[i]); seg.push(d); L += d; }
  const n = Math.max(20, Math.round(L / passo));
  const u = [];
  let j = 0, acc = 0;
  for (let k = 0; k < n; k++) {
    const alvo = (k / n) * L;
    while (j < seg.length - 1 && acc + seg[j] < alvo) { acc += seg[j]; j++; }
    const t = seg[j] ? (alvo - acc) / seg[j] : 0;
    u.push([anel[j][0] + (anel[j + 1][0] - anel[j][0]) * t, anel[j][1] + (anel[j + 1][1] - anel[j][1]) * t]);
  }
  const sg = sigmaMm / passo, R = Math.ceil(sg * 3);
  const w = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * sg * sg)));
  const ws = w.reduce((a, b) => a + b, 0);
  return u.map((_, k) => {
    let x = 0, y = 0;
    for (let i = -R; i <= R; i++) { const q = u[(k + i + n) % n], c = w[i + R]; x += q[0] * c; y += q[1] * c; }
    return [x / ws, y / ws];
  });
}

// mmPorPx: número (igual nos dois eixos) ou {x, y} (scanner calibrado por eixo)
export function lerPeca(img, { mmPorPx, limiar = null, escolher = null, espelhar = false, tolerancia = 0.05, suave = 0, bordaExata = true } = {}) {
  const { width: W, height: H } = img;
  const kx = typeof mmPorPx === 'object' ? mmPorPx.x : mmPorPx, ky = typeof mmPorPx === 'object' ? mmPorPx.y : mmPorPx;
  let lab, comps, T = limiar, claro = false, metodo = 'fundo', campo = null;
  const sem = limiar === null ? semente(img, escolher) : null;
  if (sem) {
    // método 1: pela cor da peça (cartão kraft, couro colorido, fundo não uniforme)
    metodo = 'cor';
    const r = mascaraPorCor(img, sem);
    ({ lab, comps } = componentes(r.mask, W, H));
    T = 0;
    campo = r.campo;
  } else {
    // método 2: pela diferença para a cor do fundo (fundo liso: preto fosco ou branco)
    const md = mapaDiferenca(img);
    claro = md.claro;
    T = limiar ?? limiarOtsu(md.d);
    const mask = new Uint8Array(W * H);
    for (let i = 0; i < md.d.length; i++) mask[i] = md.d[i] > T ? 1 : 0;
    ({ lab, comps } = componentes(abrir(mask, W, H, 1), W, H));
    // cor típica da peça (mediana dentro dela): o pixel de borda fica entre ela e o fundo
    const big = comps[0];
    if (big) {
      const cor = [[], [], []]; const passo = Math.max(1, Math.floor(Math.sqrt(big.px / 3000)));
      for (let y = big.y0; y <= big.y1; y += passo) for (let x = big.x0; x <= big.x1; x += passo) if (lab[y * W + x] === big.id) { const i = 4 * (y * W + x); for (let c = 0; c < 3; c++) cor[c].push(img.data[i + c]); }
      campo = campoLinear(img.data, md.fundo, cor.map(mediana));
    }
  }
  const validos = comps.filter((c) => c.px > 400);
  if (!validos.length) throw new Error('Não encontrei nenhuma peça na imagem. Toque em cima da peça, ou use fundo liso (preto fosco para peça clara, branco para peça escura).');
  let comp = validos.find((c) => !c.tocaBorda) || validos[0];
  if (escolher) { const id = lab[escolher[1] * W + escolher[0]]; const c = comps.find((q) => q.id === id); if (c) comp = c; }
  const px = contornoSubpixel(lab, comp.id, W, H, comp, bordaExata ? campo : null);
  const mm = px.map(([x, y]) => [(espelhar ? W - 1 - x : x) * kx, (H - 1 - y) * ky]);
  let poly = simplificar(suavizar(mm, suave), tolerancia);
  if (area(poly) < 0) poly = poly.slice().reverse();
  return {
    contour: poly, limiar: T, fundoClaro: claro, componente: comp, metodo,
    pecas: validos.length, tocaBorda: comp.tocaBorda,
    larguraMm: (comp.x1 - comp.x0 + 1) * kx, alturaMm: (comp.y1 - comp.y0 + 1) * ky,
    contornoPx: px,
  };
}

// Acha a régua na imagem e mede a distância entre os traços de milímetro.
// Procura uma faixa (linha ou coluna) com padrão repetido de 5 a 30 pixels e devolve pixels por mm.
export function detectarRegua(img) {
  const { width: W, height: H, data } = img;
  const lum = (x, y) => { const i = 4 * (y * W + x); return 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]; };
  let melhor = null;
  const analisa = (sinal) => {
    const n = sinal.length, m = sinal.reduce((a, b) => a + b, 0) / n;
    const s = sinal.map((v, i) => (v - m) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))));
    const pot = (per) => { let re = 0, im = 0; const w = (2 * Math.PI) / per; for (let i = 0; i < n; i++) { re += s[i] * Math.cos(w * i); im += s[i] * Math.sin(w * i); } return re * re + im * im; };
    const pers = [];
    for (let p = 5; p <= 30; p *= 1.004) pers.push(p);
    const ps = pers.map(pot);
    let k = 0; ps.forEach((v, i) => { if (v > ps[k]) k = i; });
    const med = ps.slice().sort((a, b) => a - b)[ps.length >> 1] || 1;
    // refino fino em volta do pico
    let bp = pers[k], bv = ps[k];
    for (let p = pers[k] * 0.995; p <= pers[k] * 1.005; p += pers[k] * 0.0002) { const v = pot(p); if (v > bv) { bv = v; bp = p; } }
    return { per: bp, forca: bv / med };
  };
  const passo = 8, larg = 6;
  // 1ª etapa: separa as faixas com mais "serrilhado" fino (onde a régua costuma estar)
  const faixas = [];
  const pega = (horiz, pos) => {
    const sinal = [];
    const N = horiz ? W : H;
    for (let t = 0; t < N; t++) { let a = 0; for (let k = 0; k < larg; k++) a += horiz ? lum(t, pos + k) : lum(pos + k, t); sinal.push(a / larg); }
    return sinal;
  };
  const serr = (sig) => { let e = 0; for (let i = 2; i < sig.length; i++) e += Math.abs(sig[i] - 2 * sig[i - 1] + sig[i - 2]); return e / sig.length; };
  for (let y = 0; y + larg < H; y += passo) faixas.push({ horiz: true, pos: y });
  for (let x = 0; x + larg < W; x += passo) faixas.push({ horiz: false, pos: x });
  // amostragem rápida do serrilhado (1 em cada 3 pixels ao longo da faixa)
  for (const f of faixas) {
    let e = 0, n = 0, prev2 = null, prev = null;
    const N = f.horiz ? W : H;
    for (let t = 0; t < N; t += 1) { const v = f.horiz ? lum(t, f.pos) : lum(f.pos, t); if (prev2 !== null) { e += Math.abs(v - 2 * prev + prev2); n++; } prev2 = prev; prev = v; }
    f.e = e / (n || 1);
  }
  faixas.sort((a, b) => b.e - a.e);
  // 2ª etapa: mede o período só nas melhores faixas
  for (const f of faixas.slice(0, 24)) {
    let sig = pega(f.horiz, f.pos);
    if (sig.length > 2400) sig = sig.slice(0, 2400);
    const r = analisa(sig);
    if (!melhor || r.forca > melhor.forca) melhor = { ...r, onde: f.horiz ? 'horizontal' : 'vertical', pos: f.pos };
  }
  void serr;
  // traço de meio milímetro x milímetro: escolhe o que dá um tamanho de scanner possível (até A3)
  if (melhor) {
    const cabe = (per) => (W / per) <= 320 && (H / per) <= 450;
    if (!cabe(melhor.per) && cabe(melhor.per * 2)) melhor.per *= 2;
  }
  if (!melhor || melhor.forca < 40) return null;
  return { pxPorMm: melhor.per, dpi: melhor.per * 25.4, confianca: melhor.forca, onde: melhor.onde, pos: melhor.pos };
}

// ---------- calibração do scanner por eixo ----------
// Cartão de banco/crédito (padrão ISO ID-1, igual no mundo todo): 85,60 × 53,98 mm
export const CARTAO_ISO = { maior: 85.6, menor: 53.98 };

// Mede um retângulo de medida conhecida (cartão) e devolve mm por pixel em X e em Y.
// Cada lado é a média dos pontos do trecho reto do meio (os cantos arredondados ficam de fora).
export function medirCalibracao(img, { maiorMm = CARTAO_ISO.maior, menorMm = CARTAO_ISO.menor, escolher = null } = {}) {
  const r = lerPeca(img, { mmPorPx: 1, escolher, tolerancia: 0.01, suave: 0 });
  if (r.tocaBorda) throw new Error('O cartão encosta na borda da imagem. Coloque-o mais para o meio do vidro.');
  const pts = r.contour;
  let g = anguloEndireitar(pts);
  if (Math.abs(g) > 10) throw new Error(`O cartão está torto (${Math.abs(g).toFixed(1)}°). Encoste-o na borda do vidro, reto, deitado ou em pé.`);
  // refino fino do ângulo (0,002°): a 0,05° de erro o lado já mudaria 0,05 mm
  const caixa = (a) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of girarPts(pts, a)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return (x1 - x0) * (y1 - y0); };
  let best = caixa(g);
  for (let a = g - 0.1; a <= g + 0.1; a += 0.002) { const v = caixa(a); if (v < best) { best = v; g = a; } }
  const q = girarPts(pts, g);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of q) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const w0 = x1 - x0, h0 = y1 - y0;
  // lado = média dos pontos perto da borda, só no trecho reto (20% a 80% do comprimento)
  const lado = (eixo, alvo, lo, hi, comp) => {
    const v = q.filter((p) => Math.abs(p[eixo] - alvo) < 1.5 && p[1 - eixo] > lo + 0.2 * comp && p[1 - eixo] < hi - 0.2 * comp).map((p) => p[eixo]);
    return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : alvo;
  };
  const wPx = lado(0, x1, y0, y1, h0) - lado(0, x0, y0, y1, h0);
  const hPx = lado(1, y1, x0, x1, w0) - lado(1, y0, x0, x1, w0);
  const deitado = wPx >= hPx;
  const mmX = deitado ? maiorMm : menorMm, mmY = deitado ? menorMm : maiorMm;
  const x = mmX / wPx, y = mmY / hPx;
  // confere se é mesmo o retângulo informado (proporção e cheio)
  const prop = (wPx / hPx) / (mmX / mmY);
  if (Math.abs(prop - 1) > 0.03) throw new Error(`O objeto lido não tem a proporção de ${maiorMm} × ${menorMm} mm (diferença de ${((prop - 1) * 100).toFixed(1)}%). Confira as medidas ou toque em cima do cartão.`);
  const cheio = Math.abs(area(pts)) / (w0 * h0);
  if (cheio < 0.97) throw new Error('O objeto lido não parece um retângulo (tem recortes ou não separou bem do fundo). Use fundo liso escuro e o verso liso do cartão.');
  return { x, y, angulo: g, larguraPx: wPx, alturaPx: hPx, deitado, difEixos: (y / x - 1) * 100, contornoPx: r.contornoPx };
}

// Escala a usar numa imagem nova, a partir do perfil salvo (feito numa resolução, usado em outra)
export function escalaDoPerfil(perfil, dpi) {
  if (!perfil || !dpi) return null;
  return { x: perfil.x * perfil.dpi / dpi, y: perfil.y * perfil.dpi / dpi };
}
