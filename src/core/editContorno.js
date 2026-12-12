// Edição do contorno da peça (igual à "modificação de forma" dos painéis de máquina programada):
// limpar piques, reta ou curva suave entre dois pontos, mover/apagar ponto, mover trecho.
// A costura e a janela do gabarito são recalculadas a partir do contorno editado.
import { area } from './geom.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// projeção de p no contorno fechado: {i (segmento i -> i+1), t, q (ponto), dist}
export function projetar(poly, p) {
  let best = { i: 0, t: 0, q: poly[0], dist: Infinity };
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1e-12;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2));
    const q = [a[0] + t * vx, a[1] + t * vy];
    const dist = d2(p, q);
    if (dist < best.dist) best = { i, t, q, dist };
  }
  return best;
}

// garante um vértice no ponto do contorno mais perto de p (reaproveita vértice a menos de tolV mm)
// devolve {poly, idx}
export function garantirVertice(poly, p, tolV = 0.8) {
  let iv = -1, dv = Infinity;
  poly.forEach((v, i) => { const d = d2(v, p); if (d < dv) { dv = d; iv = i; } });
  const pr = projetar(poly, p);
  if (dv <= tolV || dv <= pr.dist + 1e-9) return { poly, idx: iv };
  const novo = poly.slice();
  novo.splice(pr.i + 1, 0, pr.q);
  return { poly: novo, idx: pr.i + 1 };
}

// índices do trecho de ia até ib andando para a frente (com volta)
export function indicesTrecho(n, ia, ib) {
  const r = [];
  for (let k = ia; ; k = (k + 1) % n) { r.push(k); if (k === ib || r.length > n) break; }
  return r;
}
function compr(poly, idx) {
  let L = 0;
  for (let k = 1; k < idx.length; k++) L += d2(poly[idx[k - 1]], poly[idx[k]]);
  return L;
}

// seleciona o trecho entre dois toques: insere os dois vértices e escolhe o caminho mais curto
// (ou o outro, se outroLado). Devolve {poly, ia, ib} com o trecho indo de ia para a frente até ib.
export function selecionarTrecho(poly, pA, pB, outroLado = false) {
  let r = garantirVertice(poly, pA);
  let pl = r.poly; const a0 = pl[r.idx];
  r = garantirVertice(pl, pB);
  pl = r.poly;
  const ia = pl.findIndex((v) => v === a0), ib = r.idx;
  if (ia === ib) return null;
  const ida = compr(pl, indicesTrecho(pl.length, ia, ib));
  const volta = compr(pl, indicesTrecho(pl.length, ib, ia));
  const curto = ida <= volta;
  return (curto !== outroLado) ? { poly: pl, ia, ib } : { poly: pl, ia: ib, ib: ia };
}

// troca o miolo do trecho [ia..ib] por novos pontos (sem as pontas)
function trocarMiolo(poly, ia, ib, miolo) {
  const n = poly.length;
  const fora = indicesTrecho(n, ib, ia); // ib ... ia (o resto do contorno, com as pontas)
  const novo = [...fora.map((k) => poly[k]), ...miolo]; // ib..ia, depois o miolo novo (de ia para ib)
  return manterInicio(novo, poly[0]);
}

// reta entre as pontas do trecho
export function retaNoTrecho(poly, ia, ib) {
  return limpar(trocarMiolo(poly, ia, ib, []));
}

// curva suave: reamostra o trecho, suaviza com as pontas presas e simplifica
export function suavizarTrecho(poly, ia, ib, forca = null) {
  const idx = indicesTrecho(poly.length, ia, ib);
  const pts = idx.map((k) => poly[k]);
  const L = compr(poly, idx);
  if (L < 1) return poly;
  const passo = 0.4;
  const n = Math.max(3, Math.ceil(L / passo));
  const res = reamostrar(pts, n);
  const sig = Math.max(1, ((forca ?? L / 4) / passo));
  const R = Math.ceil(sig * 2.5);
  const out = res.map((p, i) => {
    if (i === 0 || i === res.length - 1) return p;
    let sx = 0, sy = 0, sw = 0;
    for (let k = -R; k <= R; k++) {
      const j = i + k;
      // espelha nas pontas para manter a tangente e não encolher
      let q;
      if (j < 0) q = [2 * res[0][0] - res[-j][0], 2 * res[0][1] - res[-j][1]];
      else if (j > res.length - 1) { const m = 2 * (res.length - 1) - j; q = [2 * res[res.length - 1][0] - res[m][0], 2 * res[res.length - 1][1] - res[m][1]]; }
      else q = res[j];
      const w = Math.exp(-(k * k) / (2 * sig * sig));
      sx += q[0] * w; sy += q[1] * w; sw += w;
    }
    return [sx / sw, sy / sw];
  });
  const simp = rdp(out, 0.03);
  return limpar(trocarMiolo(poly, ia, ib, simp.slice(1, -1)));
}

export function moverPontos(poly, indices, dx, dy) {
  const s = new Set(indices);
  return poly.map((p, i) => (s.has(i) ? [p[0] + dx, p[1] + dy] : p));
}

export function apagarPonto(poly, idx) {
  if (poly.length <= 3) return poly;
  return poly.filter((_, i) => i !== idx);
}

// Limpar piques automático. Pique = desvio CURTO (entrada ou saliência) numa borda que segue na mesma
// direção antes e depois. Troca o desvio por uma reta. Quinas de verdade não mudam: nelas a direção muda.
//   larguraMax: comprimento máximo do pique ao longo da borda (mm)
//   fundoMin / fundoMax: quanto o pique entra ou sai da borda (mm); abaixo de fundoMin é ruído do scanner
//   angMax: quanto a borda pode mudar de direção através do pique (graus)
export function limparPiques(poly, opc = {}) {
  // duas passadas começando em lados opostos: um pique que caiu no início da 1ª fica inteiro na 2ª
  const a = passadaPiques(poly, 0, opc);
  const b = passadaPiques(a.poly, Math.floor(a.poly.length / 2), opc);
  return { poly: limpar(manterInicio(b.poly, poly[0])), n: a.n + b.n };
}
function passadaPiques(poly, k0, { larguraMax = 5, fundoMin = 0.25, fundoMax = 2.5, angMax = 20 } = {}) {
  if (poly.length < 5) return { poly, n: 0 };
  const Q = poly.slice(k0).concat(poly.slice(0, k0));
  const n = Q.length;
  const andar = (k, dist, dir) => { // ponto a "dist" mm do vértice k, para trás (-1) ou para a frente (+1)
    let acc = 0, cur = k;
    for (let g = 0; g < n; g++) {
      const nx = (cur + dir + n) % n, L = d2(Q[cur], Q[nx]);
      if (acc + L >= dist) { const t = (dist - acc) / (L || 1); return [Q[cur][0] + t * (Q[nx][0] - Q[cur][0]), Q[cur][1] + t * (Q[nx][1] - Q[cur][1])]; }
      acc += L; cur = nx;
    }
    return Q[cur];
  };
  const ang = (u, v) => { const c = (u[0] * v[0] + u[1] * v[1]) / ((Math.hypot(...u) * Math.hypot(...v)) || 1); return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI; };
  const out = [];
  let i = 0, cont = 0;
  while (i < n) {
    out.push(Q[i]);
    let melhor = -1, arc = 0;
    for (let j = i + 1; j < n && j <= i + 400; j++) {
      arc += d2(Q[j - 1], Q[j]);
      if (arc > larguraMax * 1.6) break;
      if (j < i + 2) continue;
      const a = Q[i], b = Q[j], cx = b[0] - a[0], cy = b[1] - a[1], cL = Math.hypot(cx, cy);
      if (cL < 0.3 || cL > larguraMax) continue;
      const distLinha = (p) => Math.abs(cx * (a[1] - p[1]) - cy * (a[0] - p[0])) / cL;
      let dev = 0;
      for (let k = i + 1; k < j; k++) dev = Math.max(dev, distLinha(Q[k]));
      if (dev < fundoMin || dev > fundoMax) continue;
      // as duas pontas têm que estar sobre a linha da borda (antes e depois do pique a borda segue reta)
      // (tolerância cresce com a distância: borda escaneada ondula um pouco e pode ser levemente curva)
      const fora = [andar(i, 0.8, -1), andar(i, 2, -1), andar(j, 0.8, 1), andar(j, 2, 1)];
      const tolF = [0.25, 0.45, 0.25, 0.45];
      if (fora.some((p, k) => distLinha(p) > tolF[k])) continue;
      const ent = [a[0] - fora[1][0], a[1] - fora[1][1]], sai = [fora[3][0] - b[0], fora[3][1] - b[1]];
      if (ang(ent, [cx, cy]) <= angMax && ang([cx, cy], sai) <= angMax) melhor = j;
    }
    if (melhor > 0) { cont++; i = melhor; } else i++;
  }
  return { poly: out, n: cont };
}

// ---- auxiliares ----
// o contorno continua começando no mesmo lugar (o ponto de partida da costura não anda)
function manterInicio(poly, p0) {
  let k = 0, dm = Infinity;
  poly.forEach((p, i) => { const d = d2(p, p0); if (d < dm) { dm = d; k = i; } });
  return poly.slice(k).concat(poly.slice(0, k));
}
function reamostrar(pts, n) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + d2(pts[i - 1], pts[i]));
  const L = acc[acc.length - 1];
  const out = [];
  let j = 1;
  for (let k = 0; k <= n; k++) {
    const s = (L * k) / n;
    while (j < pts.length - 1 && acc[j] < s) j++;
    const seg = acc[j] - acc[j - 1] || 1e-12, t = Math.max(0, Math.min(1, (s - acc[j - 1]) / seg));
    out.push([pts[j - 1][0] + t * (pts[j][0] - pts[j - 1][0]), pts[j - 1][1] + t * (pts[j][1] - pts[j - 1][1])]);
  }
  return out;
}
function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  let im = 0, dm = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], vx = b[0] - a[0], vy = b[1] - a[1], L = Math.hypot(vx, vy) || 1e-12;
    const d = Math.abs(vx * (a[1] - p[1]) - vy * (a[0] - p[0])) / L;
    if (d > dm) { dm = d; im = i; }
  }
  if (dm <= eps) return [a, b];
  return rdp(pts.slice(0, im + 1), eps).slice(0, -1).concat(rdp(pts.slice(im), eps));
}
// simplificação de contorno FECHADO: divide no ponto mais longe do início
function rdpFechado(pts, eps) {
  if (pts.length < 4) return pts;
  let k = 1, dm = 0;
  pts.forEach((p, i) => { const d = d2(p, pts[0]); if (d > dm) { dm = d; k = i; } });
  const a = rdp(pts.slice(0, k + 1), eps), b = rdp(pts.slice(k).concat([pts[0]]), eps);
  return a.slice(0, -1).concat(b.slice(0, -1));
}
// tira pontos repetidos (a menos de 0,01 mm)
function limpar(poly) {
  const r = [];
  for (const p of poly) if (!r.length || d2(r[r.length - 1], p) > 0.01) r.push(p);
  while (r.length > 3 && d2(r[0], r[r.length - 1]) <= 0.01) r.pop();
  return r;
}
