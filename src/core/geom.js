// Geometria básica em milímetros. Polígono = array de [x, y].
import ClipperLib from 'clipper-lib';

const SCALE = 1000; // Clipper trabalha com inteiros: 1 mm = 1000 unidades

export const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function area(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

export function bbox(polys) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const [x, y] of p) {
    if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

export function length(path, closed) {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += dist(path[i - 1], path[i]);
  if (closed && path.length > 1) L += dist(path[path.length - 1], path[0]);
  return L;
}

// Transformação de peça na mesa: espelha (em X, no sistema da peça), gira (graus) e desloca.
export function transformPts(pts, t) {
  const a = (t.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const m = t.mirror ? -1 : 1;
  return pts.map(([x, y]) => {
    const xm = x * m;
    return [xm * c - y * s + t.x, xm * s + y * c + t.y];
  });
}

const toC = (p) => p.map(([x, y]) => ({ X: Math.round(x * SCALE), Y: Math.round(y * SCALE) }));
const fromC = (p) => p.map((q) => [q.X / SCALE, q.Y / SCALE]);

// Afastamento de polígono fechado. delta > 0 cresce, delta < 0 encolhe.
export function offsetPolygon(poly, delta, round = true) {
  const co = new ClipperLib.ClipperOffset(2, 0.02 * SCALE);
  co.AddPath(toC(poly), round ? ClipperLib.JoinType.jtRound : ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon);
  const out = new ClipperLib.Paths();
  co.Execute(out, delta * SCALE);
  return out.map(fromC).filter((p) => p.length > 2);
}

// Área de interseção entre dois conjuntos de polígonos (mm²)
export function intersectionArea(a, b) {
  const c = new ClipperLib.Clipper();
  c.AddPaths(a.map(toC), ClipperLib.PolyType.ptSubject, true);
  c.AddPaths(b.map(toC), ClipperLib.PolyType.ptClip, true);
  const out = new ClipperLib.Paths();
  c.Execute(ClipperLib.ClipType.ctIntersection, out, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
  return out.reduce((s, p) => s + Math.abs(area(fromC(p))), 0);
}

// Remove pontos repetidos e quase alinhados (limpeza leve)
export function clean(poly, tol = 0.01) {
  const out = [];
  for (const p of poly) if (!out.length || dist(out[out.length - 1], p) > tol) out.push(p);
  if (out.length > 2 && dist(out[0], out[out.length - 1]) <= tol) out.pop();
  return out;
}

// Gira a lista de um contorno fechado para começar no ponto mais próximo de uma fração do perímetro
export function rotateStart(poly, frac) {
  const L = length(poly, true);
  const target = ((frac % 1) + 1) % 1 * L;
  let acc = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const seg = dist(a, b);
    if (acc + seg >= target) {
      const k = seg ? (target - acc) / seg : 0;
      const p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      const rest = poly.slice(i + 1).concat(poly.slice(0, i + 1));
      return [p, ...rest.filter((q) => dist(q, p) > 0.01)];
    }
    acc += seg;
  }
  return poly.slice();
}

// Ponto em distância "d" ao longo de um caminho aberto (com as distâncias acumuladas "cum")
function noCaminho(piece, cum, d) {
  d = Math.max(0, Math.min(cum[cum.length - 1], d));
  let j = 1; while (j < cum.length - 1 && cum[j] < d) j++;
  const seg = cum[j] - cum[j - 1] || 1, t = (d - cum[j - 1]) / seg, a = piece[j - 1], b = piece[j];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
// Distâncias (ao longo do trecho) onde cair a agulha. Com curvaTol > 0, o ponto encurta nas curvas fechadas para o
// fio não "cortar caminho" mais que curvaTol mm por dentro da curva (flecha = ponto² / (8 × raio)).
function divisoes(piece, L, step, curvaTol, minStep) {
  const nReta = Math.max(1, Math.ceil(L / step - 0.02));
  if (!curvaTol || L < step * 1.5) return Array.from({ length: nReta - 1 }, (_, k) => (L * (k + 1)) / nReta);
  const cum = [0]; for (let j = 1; j < piece.length; j++) cum.push(cum[j - 1] + dist(piece[j - 1], piece[j]));
  // amostra a cada ~0,25 mm: raio local pela curva que passa em 3 pontos a ±w
  const M = Math.max(4, Math.ceil(L / 0.25)), w = Math.min(step / 2, 1.5);
  const us = [0]; let antes = null;
  for (let k = 0; k <= M; k++) {
    const d = (L * k) / M;
    const a = noCaminho(piece, cum, d - w), b = noCaminho(piece, cum, d), c = noCaminho(piece, cum, d + w);
    const A = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    const R = A > 1e-9 ? (dist(a, b) * dist(b, c) * dist(c, a)) / (4 * A) : Infinity;
    const l = Math.max(minStep, Math.min(step, Math.sqrt(8 * R * curvaTol)));
    if (k) us.push(us[k - 1] + (L / M) * 0.5 * (1 / antes + 1 / l));
    antes = l;
  }
  const U = us[M], n = Math.max(nReta, Math.ceil(U - 0.02));
  if (n === nReta) return Array.from({ length: n - 1 }, (_, k) => (L * (k + 1)) / n);
  const out = []; let k = 1;
  for (let q = 1; q < n; q++) {
    const alvo = (U * q) / n;
    while (k < M && us[k] < alvo) k++;
    const t = (alvo - us[k - 1]) / ((us[k] - us[k - 1]) || 1);
    out.push((L * (k - 1 + t)) / M);
  }
  return out;
}

// Divide um caminho em pontos com passo ~step, mantendo cantos (mudança de direção > cornerDeg) como pontos.
// curvaTol (mm): se > 0, encurta o ponto nas curvas fechadas (nunca abaixo de minStep).
export function resample(path, step, closed, cornerDeg = 25, curvaTol = 0, minStep = 1.5) {
  const pts = closed ? path.concat([path[0]]) : path.slice();
  // identifica cantos
  const isCorner = pts.map((p, i) => {
    if (i === 0 || i === pts.length - 1) return true;
    const a = pts[i - 1], b = pts[i + 1];
    const v1 = [p[0] - a[0], p[1] - a[1]], v2 = [b[0] - p[0], b[1] - p[1]];
    const n1 = Math.hypot(...v1), n2 = Math.hypot(...v2);
    if (!n1 || !n2) return false;
    const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (n1 * n2);
    return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI > cornerDeg;
  });
  // cantos muito próximos um do outro viram um só (evita pontos minúsculos em curvas fechadas)
  let accC = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    accC += dist(pts[i - 1], pts[i]);
    if (!isCorner[i]) continue;
    if (accC < step * 0.6) isCorner[i] = false; else accC = 0;
  }
  // trechos entre cantos, cada trecho dividido em passos iguais (nunca maiores que o pedido)
  const out = [pts[0]];
  let segStart = 0;
  for (let i = 1; i < pts.length; i++) {
    if (!isCorner[i]) continue;
    const piece = pts.slice(segStart, i + 1);
    const L = length(piece, false);
    const alvos = divisoes(piece, L, step, curvaTol, Math.min(minStep, step));
    // amostra ao longo do trecho
    let k = 0, acc = 0;
    for (let j = 1; j < piece.length && k < alvos.length; j++) {
      const a = piece[j - 1], b = piece[j], seg = dist(a, b);
      while (k < alvos.length && acc + seg >= alvos[k]) {
        const t = seg ? (alvos[k] - acc) / seg : 0;
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        k++;
      }
      acc += seg;
    }
    out.push(pts[i]);
    segStart = i;
  }
  return out; // fechado: último ponto = primeiro
}

// Gira pontos em volta da origem (graus, anti-horário)
export function girarPts(pts, graus) {
  const a = (graus * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return pts.map(([x, y]) => [x * c - y * s, x * s + y * c]);
}

// Ângulo que tira a inclinação: o que dá a menor caixa em volta (bom para peças com lados retos)
export function anguloEndireitar(pts) {
  let melhor = 0, menor = Infinity;
  const testa = (g) => { const b = bbox([girarPts(pts, g)]); const a = b.w * b.h; if (a < menor) { menor = a; melhor = g; } };
  // só corrige a inclinação (até 45° para cada lado); virar 90° fica no botão próprio
  for (let g = -45; g <= 45; g += 1) testa(g);
  const g0 = melhor;
  for (let g = g0 - 1; g <= g0 + 1; g += 0.05) testa(g);
  return Math.round(melhor * 100) / 100;
}
