// Encaixe automático: posiciona as peças na área de costura, da frente para o fundo, da esquerda para a direita.
import { bbox, intersectionArea, offsetPolygon, transformPts } from './geom.js';
import { DEFAULT_SEAM, seamStitches } from './stitches.js';
import { DEFAULT_MACHINE, retanguloPainel } from './program.js';

function windowOf(piece) {
  const s = { ...DEFAULT_SEAM, ...piece.seam };
  const w = offsetPolygon(piece.contour, s.folgaJanela || 0);
  return w.length ? w[0] : piece.contour;
}

// tenta colocar uma lista de {piece, mirror, rotulo}; devolve posições e as que não couberam
export function autoNest(items, machine, step = 2) {
  const m = { ...DEFAULT_MACHINE, ...machine };
  const lim = { x0: m.margem, y0: m.margem, x1: m.areaX - m.margem, y1: m.areaY - m.margem - (m.faixaBarra || 0) };
  const P = retanguloPainel(m); // os PONTOS também precisam ficar dentro do limite do painel
  const placed = []; // {poly(expandido), bb}
  const out = [], sobra = [];
  for (const it of items) {
    const w = windowOf(it.piece);
    let pontos = [];
    try { pontos = seamStitches(it.piece).flatMap((q) => q.stitches); } catch { /* sem costura */ }
    let best = null;
    for (const rot of [0, 180, 90, 270]) {
      const local = transformPts(w, { x: 0, y: 0, rot, mirror: it.mirror });
      const lb = bbox([local]);
      const grow = offsetPolygon(local, m.espacoJanelas / 2, false)[0] || local;
      // faixa de x e y permitida: janela dentro da área e pontos dentro do limite do painel
      let xa = lim.x0 - lb.x0, xb = lim.x1 - lb.x1, ya = lim.y0 - lb.y0, yb = lim.y1 - lb.y1;
      if (P && pontos.length) {
        const sb = bbox([transformPts(pontos, { x: 0, y: 0, rot, mirror: it.mirror })]);
        xa = Math.max(xa, P.x0 - sb.x0); xb = Math.min(xb, P.x1 - sb.x1);
        ya = Math.max(ya, P.y0 - sb.y0); yb = Math.min(yb, P.y1 - sb.y1);
      }
      for (let y = ya; y <= yb + 1e-9; y += step) {
        let found = null;
        for (let x = xa; x <= xb + 1e-9; x += step) {
          const bb = { x0: x + lb.x0 - m.espacoJanelas / 2, x1: x + lb.x1 + m.espacoJanelas / 2, y0: y + lb.y0 - m.espacoJanelas / 2, y1: y + lb.y1 + m.espacoJanelas / 2 };
          let ok = true;
          for (const pl of placed) {
            if (bb.x0 >= pl.bb.x1 || bb.x1 <= pl.bb.x0 || bb.y0 >= pl.bb.y1 || bb.y1 <= pl.bb.y0) continue;
            const moved = grow.map(([px, py]) => [px + x, py + y]);
            if (intersectionArea([moved], [pl.poly]) > 0.05) { ok = false; break; }
          }
          if (ok) { found = { x, y, rot, bb, poly: grow.map(([px, py]) => [px + x, py + y]) }; break; }
        }
        if (found) {
          // preferência: mais perto da frente; empate -> mais à esquerda
          const score = found.y + lb.y1 + found.x * 0.001;
          if (!best || score < best.score) best = { ...found, score };
          break;
        }
      }
    }
    if (best) {
      placed.push({ poly: best.poly, bb: best.bb });
      out.push({ pieceId: it.piece.id, x: Math.round(best.x * 10) / 10, y: Math.round(best.y * 10) / 10, rot: best.rot, mirror: !!it.mirror, rotulo: it.rotulo });
    } else sobra.push(it);
  }
  return { posicoes: out, sobra };
}
