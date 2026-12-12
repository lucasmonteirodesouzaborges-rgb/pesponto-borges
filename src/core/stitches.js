// Gera as linhas de costura de uma peça (no sistema de coordenadas da própria peça, em mm).
import { area, dist, length, offsetPolygon, resample, rotateStart } from './geom.js';

export const DEFAULT_SEAM = {
  modo: 'auto',          // 'auto' = paralela à borda; 'dxf' = usa as linhas da camada COSTURA do desenho
  distBorda: 1.5,        // mm da borda até a costura
  linhas: 1,             // quantas linhas paralelas
  espacamento: 3,        // mm entre linhas paralelas
  ponto: 3.0,            // comprimento do ponto, mm
  trechos: [{ de: 0, ate: 1 }], // partes do contorno que levam costura (0 a 1 = volta inteira)
  inicio: 0,             // onde começa a volta (0 a 1 do perímetro)
  sentido: 'horario',
  arremate: { tipo: 'vaivem', pontos: 3, passo: 1.5 },
  folgaJanela: 0,        // mm de folga da janela do gabarito sobre o contorno (0 = encaixe na pressão)
  curvaTol: 0.2,         // ponto menor nas curvas: o fio pode "cortar caminho" no máximo isto por dentro da curva (0 = ponto sempre igual), mm
  pontoMinCurva: 1.5,    // nas curvas, o ponto não fica menor que isto, mm
};

// pontos ao longo de um caminho em distâncias dadas
function pointsAt(path, dists) {
  const out = [];
  let i = 1, acc = 0;
  for (const d of dists) {
    if (d < acc) { i = 1; acc = 0; } // distâncias voltando (arremate do fim): recomeça do início, nunca extrapola
    while (i < path.length && acc + dist(path[i - 1], path[i]) < d) { acc += dist(path[i - 1], path[i]); i++; }
    if (i >= path.length) { out.push(path[path.length - 1]); continue; }
    const a = path[i - 1], b = path[i], seg = dist(a, b) || 1;
    const t = Math.max(0, Math.min(1, (d - acc) / seg));
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

// Junta pontos muito próximos (sobra de canto perto do início, detalhe minúsculo do desenho).
// O primeiro e o último ponto nunca saem do lugar.
export function limparCurtos(pts, min) {
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) if (dist(out[out.length - 1], pts[i]) >= min) out.push(pts[i]);
  const last = pts[pts.length - 1];
  while (out.length > 1 && dist(out[out.length - 1], last) < min) out.pop();
  out.push(last);
  return out;
}

// Divide o caminho em pontos e aplica o arremate. Devolve lista de pontos de costura.
export function stitchPath(path, closed, s) {
  const p = closed ? path.concat([path[0]]) : path;
  const L = length(p, false);
  if (L < 0.5) return [];
  let base = limparCurtos(resample(path, s.ponto, closed, 25, s.curvaTol || 0, s.pontoMinCurva || 1.5), Math.min(1.0, s.ponto * 0.5));
  const a = s.arremate || { tipo: 'nenhum' };
  const n = Math.max(0, Math.round(a.pontos || 0));
  const st = Math.max(0.3, a.passo || 1);
  if (a.tipo === 'condensado' && n > 0 && L > 2 * n * st) {
    const ini = pointsAt(p, Array.from({ length: n }, (_, k) => (k + 1) * st));
    const fim = pointsAt(p, Array.from({ length: n }, (_, k) => L - (n - k) * st));
    const cum = []; let acc = 0;
    base.forEach((q, i) => { if (i) acc += dist(base[i - 1], q); cum.push(acc); });
    const mid = base.filter((_, i) => cum[i] > n * st + s.ponto * 0.4 && cum[i] < L - n * st - s.ponto * 0.4);
    base = [base[0], ...ini, ...mid, ...fim, base[base.length - 1]];
  }
  if (a.tipo === 'vaivem' && n > 0 && L > n * st * 2) {
    const fwd = pointsAt(p, Array.from({ length: n + 1 }, (_, k) => k * st));
    const ini = [...fwd, ...fwd.slice(0, -1).reverse()];
    const bk = pointsAt(p, Array.from({ length: n + 1 }, (_, k) => L - k * st));
    const fim = [...bk.slice(1), ...bk.slice(0, -1).reverse()];
    base = [...ini, ...base.slice(1), ...fim];
  }
  if (a.tipo === 'sobreposicao' && closed && n > 0) {
    base = base.concat(base.slice(1, n + 1));
  }
  return base;
}

// Corta um contorno fechado nos trechos pedidos (frações do perímetro, a partir do início)
function cutTrechos(poly, trechos) {
  const full = trechos.length === 1 && trechos[0].de <= 0 && trechos[0].ate >= 1;
  if (full) return [{ pts: poly, closed: true }];
  const ring = poly.concat([poly[0]]);
  const L = length(ring, false);
  const duplo = poly.concat(poly).concat([poly[0]]); // permite trecho que passa pelo ponto de início
  return trechos.filter((t) => t.ate !== t.de).map((t) => {
    const ate = t.ate > t.de ? t.ate : t.ate + 1;
    const n = Math.max(2, Math.ceil(((ate - t.de) * L) / 0.5));
    const ds = Array.from({ length: n + 1 }, (_, k) => (t.de + ((ate - t.de) * k) / n) * L);
    return { pts: pointsAt(duplo, ds), closed: false };
  });
}

// Anel da 1ª linha de costura (o mesmo usado pelos trechos) e a posição de um ponto nele (0 a 1)
export function anelCostura(piece) {
  const s = { ...DEFAULT_SEAM, ...piece.seam };
  const offs = offsetPolygon(piece.contour, -s.distBorda);
  if (!offs.length) return null;
  let ring = offs.reduce((m, q) => (Math.abs(area(q)) > Math.abs(area(m)) ? q : m));
  const cw = area(ring) < 0;
  if ((s.sentido === 'horario') !== cw) ring = ring.slice().reverse();
  return rotateStart(ring, s.inicio || 0);
}
export function fracaoNoAnel(ring, p) {
  const anel = ring.concat([ring[0]]);
  const L = length(anel, false);
  let melhor = Infinity, pos = 0, acc = 0;
  for (let i = 1; i < anel.length; i++) {
    const a = anel[i - 1], b = anel[i], vx = b[0] - a[0], vy = b[1] - a[1], seg = Math.hypot(vx, vy) || 1e-9;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (seg * seg)));
    const d = Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy);
    if (d < melhor) { melhor = d; pos = acc + t * seg; }
    acc += seg;
  }
  return { f: pos / L, distancia: melhor };
}

// Costuras (caminhos) de uma peça
export function seamPaths(piece) {
  const s = { ...DEFAULT_SEAM, ...piece.seam };
  if (s.modo === 'dxf' && piece.dxfSeams?.length) {
    return piece.dxfSeams.map((q) => ({ pts: q.pts, closed: q.closed }));
  }
  const out = [];
  for (let i = 0; i < Math.max(1, s.linhas); i++) {
    const d = s.distBorda + i * s.espacamento;
    const offs = offsetPolygon(piece.contour, -d);
    if (!offs.length) continue;
    let ring = offs.reduce((m, q) => (Math.abs(area(q)) > Math.abs(area(m)) ? q : m));
    const cw = area(ring) < 0; // y para cima: área negativa = horário
    if ((s.sentido === 'horario') !== cw) ring = ring.slice().reverse();
    ring = rotateStart(ring, s.inicio || 0);
    out.push(...cutTrechos(ring, s.trechos || [{ de: 0, ate: 1 }]));
  }
  return out;
}

export function seamStitches(piece) {
  const s = { ...DEFAULT_SEAM, ...piece.seam };
  return seamPaths(piece).map((q) => ({ ...q, stitches: stitchPath(q.pts, q.closed, s) }));
}

// ---------- Edição de trechos (somar / apagar) ----------
// Trecho = {de, ate} em fração da volta (0 a 1). Se ate < de, o trecho passa pelo ponto de partida.
const EPS_T = 1e-4;
function paraIntervalos(trechos) {
  const iv = [];
  for (const t of trechos || []) {
    if (t.de <= EPS_T && t.ate >= 1 - EPS_T) { iv.push([0, 1]); continue; }
    if (Math.abs(t.ate - t.de) < EPS_T) continue;
    if (t.ate > t.de) iv.push([t.de, t.ate]);
    else { iv.push([t.de, 1]); iv.push([0, t.ate]); }
  }
  return unirIntervalos(iv);
}
function unirIntervalos(iv) {
  const o = iv.filter((a) => a[1] - a[0] > EPS_T).sort((a, b) => a[0] - b[0]);
  const r = [];
  for (const a of o) {
    const u = r[r.length - 1];
    if (u && a[0] <= u[1] + EPS_T) u[1] = Math.max(u[1], a[1]);
    else r.push([a[0], a[1]]);
  }
  return r;
}
function subtrairIntervalos(iv, corte) {
  let r = iv;
  for (const [c0, c1] of corte) {
    const n = [];
    for (const [a, b] of r) {
      if (c1 <= a || c0 >= b) { n.push([a, b]); continue; }
      if (c0 > a) n.push([a, c0]);
      if (c1 < b) n.push([c1, b]);
    }
    r = n;
  }
  return r.filter((a) => a[1] - a[0] > EPS_T);
}
function paraTrechos(iv) {
  if (!iv.length) return [];
  if (iv.length === 1 && iv[0][0] <= EPS_T && iv[0][1] >= 1 - EPS_T) return [{ de: 0, ate: 1 }];
  const r = iv.map(([a, b]) => ({ de: a, ate: b }));
  // junta o pedaço que termina no fim da volta com o que começa no início: uma costura só, sem corte de linha à toa
  if (r.length > 1 && r[0].de <= EPS_T && r[r.length - 1].ate >= 1 - EPS_T) {
    const ult = r.pop(), pri = r.shift();
    r.push({ de: ult.de, ate: pri.ate });
  }
  return r;
}
export function voltaInteira(trechos) {
  const iv = paraIntervalos(trechos);
  return iv.length === 1 && iv[0][0] <= EPS_T && iv[0][1] >= 1 - EPS_T;
}
// op: 'somar' | 'apagar'; arco: {de, ate} (pode passar pelo início)
export function editarTrechos(trechos, arco, op) {
  const base = paraIntervalos(trechos);
  const a = paraIntervalos([arco]);
  return paraTrechos(op === 'apagar' ? subtrairIntervalos(base, a) : unirIntervalos([...base, ...a]));
}
// arco mais curto entre duas frações (e o outro, para "inverter")
export function arcoCurto(fa, fb) {
  const ida = (((fb - fa) % 1) + 1) % 1;
  return ida <= 0.5 ? { de: fa, ate: fb } : { de: fb, ate: fa };
}

export function pontoNoAnel(ring, f) {
  const anel = ring.concat([ring[0]]);
  const L = length(anel, false);
  return pointsAt(anel, [((((f % 1) + 1) % 1) * L)])[0];
}
// Mantém os trechos no MESMO lugar da peça quando muda ponto de partida, sentido ou distância da borda
export function remapearTrechos(pecaAntes, seamNovo) {
  const sA = { ...DEFAULT_SEAM, ...pecaAntes.seam };
  const tr = sA.trechos || [{ de: 0, ate: 1 }];
  if (voltaInteira(tr) || !tr.length) return tr;
  const rA = anelCostura(pecaAntes);
  const rN = anelCostura({ ...pecaAntes, seam: { ...sA, ...seamNovo } });
  if (!rA || !rN) return tr;
  const inv = (seamNovo.sentido || sA.sentido) !== sA.sentido;
  return tr.map((t) => {
    const de = fracaoNoAnel(rN, pontoNoAnel(rA, t.de)).f;
    const ate = fracaoNoAnel(rN, pontoNoAnel(rA, t.ate)).f;
    return inv ? { de: ate, ate: de } : { de, ate };
  });
}

// ---------- Regra de segurança da agulha ----------
// Nenhum ponto (costura ou arremate) pode ficar fora da peça nem a menos de `folga` mm da borda da janela do gabarito.
function dentro(poly, [x, y]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function distBorda(poly, p) {
  let m = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1e-12;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2));
    m = Math.min(m, Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy));
  }
  return m;
}
// Bordas que a agulha precisa respeitar (no sistema da peça): janela (a menor entre peça e janela) e furos
export function limitesAgulha(piece) {
  const s = { ...DEFAULT_SEAM, ...piece.seam };
  const jans = offsetPolygon(piece.contour, Math.min(0, s.folgaJanela || 0));
  const jan = jans.length ? jans.reduce((m, q) => (Math.abs(area(q)) > Math.abs(area(m)) ? q : m)) : piece.contour;
  return { jan, furos: piece.furos || [] };
}
// distância do ponto até a borda que vale (negativo = fora da peça ou dentro de um furo)
export function folgaDoPonto({ jan, furos }, p) {
  let d = dentro(jan, p) ? distBorda(jan, p) : -distBorda(jan, p);
  for (const f of furos) { const df = dentro(f, p) ? -distBorda(f, p) : distBorda(f, p); d = Math.min(d, df); }
  return d;
}
// devolve [{p, d}] dos pontos perigosos (d negativo = fora da peça)
export function pontosPerigosos(piece, folga = 0.8) {
  const s = { ...DEFAULT_SEAM, ...piece.seam };
  const jans = offsetPolygon(piece.contour, Math.min(0, s.folgaJanela || 0)); // borda que vale: a menor entre peça e janela
  const jan = jans.length ? jans.reduce((m, q) => (Math.abs(area(q)) > Math.abs(area(m)) ? q : m)) : piece.contour;
  const furos = piece.furos || [];
  const out = [];
  for (const c of seamStitches(piece)) for (const p of c.stitches) {
    let d = dentro(jan, p) ? distBorda(jan, p) : -distBorda(jan, p);
    for (const f of furos) { const df = dentro(f, p) ? -distBorda(f, p) : distBorda(f, p); d = Math.min(d, df); }
    if (d < folga - 1e-6) out.push({ p, d });
  }
  return out;
}

// Mantém os trechos no mesmo lugar quando o CONTORNO muda (edição de piques, retas, pontos)
export function remapearPorContorno(pecaAntes, pecaDepois) {
  const sA = { ...DEFAULT_SEAM, ...pecaAntes.seam };
  const tr = sA.trechos || [{ de: 0, ate: 1 }];
  if (voltaInteira(tr) || !tr.length) return tr;
  const rA = anelCostura(pecaAntes), rN = anelCostura(pecaDepois);
  if (!rA || !rN) return tr;
  return tr.map((t) => ({ de: fracaoNoAnel(rN, pontoNoAnel(rA, t.de)).f, ate: fracaoNoAnel(rN, pontoNoAnel(rA, t.ate)).f }));
}
