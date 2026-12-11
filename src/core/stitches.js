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
};

// pontos ao longo de um caminho em distâncias dadas
function pointsAt(path, dists) {
  const out = [];
  let i = 1, acc = 0;
  for (const d of dists) {
    while (i < path.length && acc + dist(path[i - 1], path[i]) < d) { acc += dist(path[i - 1], path[i]); i++; }
    if (i >= path.length) { out.push(path[path.length - 1]); continue; }
    const a = path[i - 1], b = path[i], seg = dist(a, b) || 1;
    const t = (d - acc) / seg;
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
  let base = limparCurtos(resample(path, s.ponto, closed), Math.min(1.0, s.ponto * 0.5));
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
