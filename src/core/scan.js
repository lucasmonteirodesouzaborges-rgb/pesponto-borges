// Leitura de peça escaneada: separa a peça do fundo e devolve o contorno em mm.
// Trabalha com {width, height, data: RGBA} (igual ao ImageData do navegador).
import { area, dist } from './geom.js';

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

// Contorno externo com precisão abaixo do pixel: borra levemente a máscara e segue a linha de 50%.
export function contornoSubpixel(lab, id, W, H, comp) {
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

// Fluxo completo: imagem -> contorno da maior peça em mm (Y para cima), opcionalmente espelhado
export function lerPeca(img, { mmPorPx, limiar = null, escolher = null, espelhar = false, tolerancia = 0.05 } = {}) {
  const { width: W, height: H } = img;
  const { d, claro } = mapaDiferenca(img);
  const T = limiar ?? limiarOtsu(d);
  const mask = new Uint8Array(W * H);
  for (let i = 0; i < d.length; i++) mask[i] = d[i] > T ? 1 : 0;
  // limpa sujeira pequena: abre 1 pixel (erosão + dilatação)
  const er = new Uint8Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; er[i] = mask[i] & mask[i - 1] & mask[i + 1] & mask[i - W] & mask[i + W]; }
  const op = new Uint8Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; op[i] = er[i] | er[i - 1] | er[i + 1] | er[i - W] | er[i + W]; }
  const { lab, comps } = componentes(op, W, H);
  const validos = comps.filter((c) => c.px > 400);
  if (!validos.length) throw new Error('Não encontrei nenhuma peça na imagem. Confira o fundo (preto fosco ou branco) e o limiar.');
  let comp = validos.find((c) => !c.tocaBorda) || validos[0];
  if (escolher) { const id = lab[escolher[1] * W + escolher[0]]; const c = comps.find((q) => q.id === id); if (c) comp = c; }
  const px = contornoSubpixel(lab, comp.id, W, H, comp);
  const mm = px.map(([x, y]) => [(espelhar ? W - 1 - x : x) * mmPorPx, (H - 1 - y) * mmPorPx]);
  let poly = simplificar(mm, tolerancia);
  if (area(poly) < 0) poly = poly.slice().reverse();
  return {
    contour: poly, limiar: T, fundoClaro: claro, componente: comp,
    pecas: validos.length, tocaBorda: comp.tocaBorda,
    larguraMm: (comp.x1 - comp.x0 + 1) * mmPorPx, alturaMm: (comp.y1 - comp.y0 + 1) * mmPorPx,
    contornoPx: px,
  };
}
