// Lê um DXF (AutoCAD, CorelDRAW, LibreCAD) e devolve contornos fechados e linhas de costura.
import DxfParser from 'dxf-parser';
import { area, dist, clean } from './geom.js';

const UNIT_MM = { 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000 };
const SEAM_LAYER = /COSTURA|SEAM|PESPONTO|STITCH/i;

function arcPts(cx, cy, r, a0, a1, ccw = true) {
  let sweep = a1 - a0;
  if (ccw) { while (sweep <= 0) sweep += Math.PI * 2; } else { while (sweep >= 0) sweep -= Math.PI * 2; }
  const n = Math.max(8, Math.ceil(Math.abs(sweep) * r / 0.5)); // ~0,5 mm por segmento
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (sweep * i) / n;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

function bulgePts(p1, p2, bulge) {
  if (!bulge) return [p1, p2];
  const d = dist(p1, p2);
  const theta = 4 * Math.atan(bulge);
  const r = d / (2 * Math.sin(theta / 2));
  const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2;
  const h = Math.sqrt(Math.max(0, r * r - (d / 2) ** 2)) * Math.sign(bulge) * (Math.abs(theta) > Math.PI ? -1 : 1);
  const ux = (p2[0] - p1[0]) / d, uy = (p2[1] - p1[1]) / d;
  const cx = mx - uy * h, cy = my + ux * h;
  const a0 = Math.atan2(p1[1] - cy, p1[0] - cx), a1 = Math.atan2(p2[1] - cy, p2[0] - cx);
  return arcPts(cx, cy, Math.abs(r), a0, a1, bulge > 0);
}

function polyFromVertices(vs, closed) {
  const out = [];
  const n = vs.length;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = vs[i], b = vs[(i + 1) % n];
    const seg = bulgePts([a.x, a.y], [b.x, b.y], a.bulge || 0);
    if (out.length) seg.shift();
    out.push(...seg);
  }
  if (n === 1) out.push([vs[0].x, vs[0].y]);
  return out;
}

// B-spline (de Boor) amostrada
function splinePts(e) {
  const P = (e.controlPoints || []).map((p) => [p.x, p.y]);
  const k = e.degreeOfSplineCurve || 3;
  const U = e.knotValues;
  if (!U || P.length <= k) return (e.fitPoints || e.controlPoints || []).map((p) => [p.x, p.y]);
  const N = Math.max(40, P.length * 12);
  const u0 = U[k], u1 = U[U.length - k - 1];
  const out = [];
  for (let s = 0; s <= N; s++) {
    let u = u0 + ((u1 - u0) * s) / N;
    if (s === N) u -= 1e-9;
    let i = k;
    while (i < U.length - k - 2 && u >= U[i + 1]) i++;
    const d = [];
    for (let j = 0; j <= k; j++) d.push(P[i - k + j].slice());
    for (let r = 1; r <= k; r++) {
      for (let j = k; j >= r; j--) {
        const ii = i - k + j;
        const den = U[ii + k - r + 1] - U[ii];
        const a = den ? (u - U[ii]) / den : 0;
        d[j] = [(1 - a) * d[j - 1][0] + a * d[j][0], (1 - a) * d[j - 1][1] + a * d[j][1]];
      }
    }
    out.push(d[k]);
  }
  return out;
}

function ellipsePts(e) {
  const cx = e.center.x, cy = e.center.y;
  const mx = e.majorAxisEndPoint.x, my = e.majorAxisEndPoint.y;
  const a = Math.hypot(mx, my), b = a * e.axisRatio, rot = Math.atan2(my, mx);
  let t0 = e.startAngle ?? 0, t1 = e.endAngle ?? Math.PI * 2;
  while (t1 <= t0) t1 += Math.PI * 2;
  const n = Math.max(24, Math.ceil(((t1 - t0) * a) / 0.5));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const x = a * Math.cos(t), y = b * Math.sin(t);
    out.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return out;
}

// Junta pedaços abertos cujas pontas se tocam (tolerância em mm)
function chain(segs, tol = 0.1) {
  const open = segs.map((s) => s.slice());
  const closed = [], rest = [];
  while (open.length) {
    let cur = open.shift();
    let grew = true;
    while (grew) {
      grew = false;
      for (let i = 0; i < open.length; i++) {
        const s = open[i];
        const e = cur[cur.length - 1];
        if (dist(e, s[0]) < tol) { cur = cur.concat(s.slice(1)); }
        else if (dist(e, s[s.length - 1]) < tol) { cur = cur.concat(s.slice().reverse().slice(1)); }
        else if (dist(cur[0], s[s.length - 1]) < tol) { cur = s.concat(cur.slice(1)); }
        else if (dist(cur[0], s[0]) < tol) { cur = s.slice().reverse().concat(cur.slice(1)); }
        else continue;
        open.splice(i, 1); grew = true; break;
      }
    }
    if (cur.length > 2 && dist(cur[0], cur[cur.length - 1]) < tol) closed.push(clean(cur));
    else rest.push(cur);
  }
  return { closed, open: rest };
}

// Pontos de uma entidade, no sistema do desenho (sem escala de unidade). null = não é linha de desenho.
function entityPts(e, warn) {
  let pts = null, isClosed = false;
  // desenho espelhado no CAD: a entidade fica com o eixo Z invertido (-1) e o X sai trocado de lado
  const espelho = (e.extrusionDirectionZ ?? e.extrusionDirection?.z ?? 1) < 0;
  switch (e.type) {
    case 'LWPOLYLINE': case 'POLYLINE':
      if (!e.vertices?.length) break;
      isClosed = !!e.shape || (e.vertices.length > 2 && dist([e.vertices[0].x, e.vertices[0].y], [e.vertices.at(-1).x, e.vertices.at(-1).y]) < 1e-6);
      pts = polyFromVertices(e.vertices, !!e.shape);
      break;
    case 'LINE': pts = e.vertices.map((v) => [v.x, v.y]); break;
    case 'ARC': pts = arcPts(e.center.x, e.center.y, e.radius, e.startAngle, e.endAngle, true); break;
    case 'CIRCLE': pts = arcPts(e.center.x, e.center.y, e.radius, 0, Math.PI * 2, true); pts.pop(); isClosed = true; break;
    case 'SPLINE': pts = splinePts(e); isClosed = !!e.closed; break;
    case 'ELLIPSE': pts = ellipsePts(e); break;
    default: if (!['TEXT', 'MTEXT', 'DIMENSION', 'POINT', 'HATCH', 'INSERT', 'ATTDEF', 'ATTRIB'].includes(e.type)) warn.push(e.type);
  }
  if (pts && espelho && e.type !== 'LINE') pts = pts.map(([x, y]) => [-x, y]);
  return pts ? { pts, isClosed } : null;
}

// Desmonta os BLOCOS (desenho agrupado / INSERT): devolve as entidades com a posição, escala e giro aplicados
function explodir(entities, blocks, warn, nivel = 0, tf = null) {
  const out = [];
  for (const e of entities || []) {
    if (e.type !== 'INSERT') { out.push({ e, tf }); continue; }
    const b = blocks?.[e.name];
    if (!b || nivel > 8) { warn.push(`bloco "${e.name}" não encontrado`); continue; }
    const sx = e.xScale ?? 1, sy = e.yScale ?? 1, r = ((e.rotation || 0) * Math.PI) / 180;
    const bx = b.position?.x || 0, by = b.position?.y || 0, px = e.position?.x || 0, py = e.position?.y || 0;
    const espelho = (e.extrusionDirection?.z ?? 1) < 0;
    const c = Math.cos(r), sn = Math.sin(r);
    const mine = ([x, y]) => {
      const lx = (x - bx) * sx, ly = (y - by) * sy;
      let X = px + lx * c - ly * sn; const Y = py + lx * sn + ly * c;
      if (espelho) X = -X;
      return [X, Y];
    };
    const comp = tf ? (p) => tf(mine(p)) : mine;
    const cols = Math.max(1, e.columnCount || 1), rows = Math.max(1, e.rowCount || 1);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const ox = i * (e.columnSpacing || 0), oy = j * (e.rowSpacing || 0);
      const t = (ox || oy) ? (p) => comp([p[0] + ox / (sx || 1), p[1] + oy / (sy || 1)]) : comp;
      out.push(...explodir(b.entities, blocks, warn, nivel + 1, t).map((q) => ({ ...q, layer: q.layer || (q.e.layer === '0' ? e.layer : undefined) })));
    }
  }
  return out;
}

export function parseDxf(text) {
  const dxf = new DxfParser().parseSync(text);
  const units = dxf.header?.$INSUNITS;
  const k = UNIT_MM[units] || 1;
  const buckets = { contour: [], seam: [] };
  const closedDirect = { contour: [], seam: [] };
  const warn = [];
  const itens = explodir(dxf.entities, dxf.blocks, warn);
  const deBloco = itens.filter((q) => q.tf).length;
  for (const { e, tf, layer } of itens) {
    if (e.inPaperSpace) continue;
    const kind = SEAM_LAYER.test(layer || e.layer || '') ? 'seam' : 'contour';
    const r = entityPts(e, warn);
    if (!r || r.pts.length < 2) continue;
    let pts = tf ? r.pts.map(tf) : r.pts;
    pts = pts.map(([x, y]) => [x * k, y * k]);
    if (r.isClosed) closedDirect[kind].push(clean(pts)); else buckets[kind].push(pts);
  }
  const c = chain(buckets.contour);
  const s = chain(buckets.seam);
  const contours = closedDirect.contour.concat(c.closed).filter((p) => p.length > 2 && Math.abs(area(p)) > 1);
  const seams = closedDirect.seam.map((p) => ({ pts: p, closed: true }))
    .concat(s.closed.map((p) => ({ pts: p, closed: true })))
    .concat(s.open.map((p) => ({ pts: p, closed: false })));
  if (c.open.length) warn.push(`${c.open.length} linha(s) do contorno não fecham (pontas soltas). Feche o desenho no CAD.`);
  const unidadeNome = { 1: 'polegada', 2: 'pé', 4: 'mm', 5: 'cm', 6: 'metro' }[units];
  return { contours, seams, units: unidadeNome || (units ? `código ${units}` : 'não informado'), semUnidade: !UNIT_MM[units], deBloco, warn: [...new Set(warn)] };
}

// Medida suspeita: a peça importada é pequena ou grande demais para ser uma peça de verdade
// devolve null ou { motivo, sugestoes: [{fator, rotulo}] }
export function medidaSuspeita(w, h, areaX = 350, areaY = 200) {
  const maior = Math.max(w, h);
  if (maior < 8) return { motivo: `A peça ficou com só ${maior.toFixed(1)} mm. O desenho provavelmente está em polegada ou centímetro.`, sugestoes: [{ fator: 25.4, rotulo: 'Estava em polegada (×25,4)' }, { fator: 10, rotulo: 'Estava em cm (×10)' }] };
  if (w > areaX * 1.5 || h > areaY * 1.5) return { motivo: `A peça ficou com ${w.toFixed(0)} × ${h.toFixed(0)} mm, maior que a área da máquina. O desenho provavelmente está em outra unidade.`, sugestoes: [{ fator: 1 / 25.4, rotulo: 'O arquivo dizia polegada, mas era mm (÷25,4)' }, { fator: 0.1, rotulo: 'Ficou 10× grande (÷10)' }] };
  return null;
}
