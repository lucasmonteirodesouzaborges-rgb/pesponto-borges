// Monta o programa de costura a partir da mesa (peças posicionadas) e confere tudo.
import { bbox, dist, intersectionArea, offsetPolygon, transformPts } from './geom.js';
import { seamStitches, DEFAULT_SEAM, pontosPerigosos } from './stitches.js';

export const DEFAULT_MACHINE = {
  nome: 'Tecneo TC-3520',
  calibrada: false,      // vira true quando o assistente de calibração é concluído
  calibradaEm: null,
  diamCalcador: null,    // diâmetro externo do calcador, mm
  escalaX: 1, escalaY: 1, // correção de medida se a máquina andar diferente do programado
  areaX: 350,            // largura da área de costura, mm
  areaY: 200,            // profundidade da área de costura, mm
  origemX: 175,          // posição da origem dentro da área, mm a partir do canto esquerdo
  origemY: 0,            // mm a partir da borda da frente (perto do operador)
  margem: 3,             // folga do calcador até o limite da área, mm
  faixaBarra: 0,         // faixa livre junto à barra de arraste (fundo da área), mm
  passoMax: 12.1,        // maior ponto/salto aceito pelo DST, mm
  pontoMin: 1.0,         // menor ponto aceito antes de avisar, mm
  corte: 'tajima',       // como gravar o corte de linha no DST
  inverterX: false,
  inverterY: false,
  voltarOrigem: true,    // terminar voltando à origem
  ppm: 1500,             // velocidade média de costura para estimar tempo (pontos por minuto)
  folgaAgulha: 0.8,      // distância mínima de qualquer ponto até a borda da janela (agulha não bate no gabarito), mm
  espacoJanelas: 6,      // distância mínima entre janelas do gabarito, mm
  // Limite de área aceito pelo PAINEL (parâmetros 460/461), medido da origem, nos eixos do arquivo DST.
  // Valores iniciais = programa 102, que carregou (o 103 passou 3 mm na frente e deu M-111).
  limPainel: { ativo: true, xMais: 57.2, xMenos: 53.7, yMais: 47.5, yMenos: 41.8 },
};

// Retângulo (na mesa, mm) onde os PONTOS podem ficar para o painel aceitar o arquivo. null = sem limite.
export function retanguloPainel(machine) {
  const m = { ...DEFAULT_MACHINE, ...machine };
  const L = m.limPainel;
  if (!L || !L.ativo) return null;
  const ex = m.escalaX || 1, ey = m.escalaY || 1;
  const [x0, x1] = m.inverterX ? [-L.xMais / ex, L.xMenos / ex] : [-L.xMenos / ex, L.xMais / ex];
  const [y0, y1] = m.inverterY ? [-L.yMais / ey, L.yMenos / ey] : [-L.yMenos / ey, L.yMais / ey];
  return { x0: m.origemX + x0, x1: m.origemX + x1, y0: m.origemY + y0, y1: m.origemY + y1 };
}
// nome físico de cada limite (depende da calibração dos eixos)
export function nomesLimites(machine) {
  const m = { ...DEFAULT_MACHINE, ...machine };
  return {
    xMais: m.inverterX ? 'esquerda' : 'direita', xMenos: m.inverterX ? 'direita' : 'esquerda',
    yMais: m.inverterY ? 'frente' : 'fundo', yMenos: m.inverterY ? 'fundo' : 'frente',
  };
}

// Polígonos da peça já posicionada na mesa
export function placedContour(piece, inst) {
  return transformPts(piece.contour, inst);
}

export function placedWindow(piece, inst) {
  const s = { ...DEFAULT_SEAM, ...piece.seam };
  const w = offsetPolygon(piece.contour, s.folgaJanela || 0);
  return (w.length ? w : [piece.contour]).map((p) => transformPts(p, inst));
}

// Confere posições: dentro da área e sem encostar em outra peça
export function checkLayout(project) {
  const m = { ...DEFAULT_MACHINE, ...project.machine };
  const byId = Object.fromEntries(project.pieces.map((p) => [p.id, p]));
  const probs = {};
  const P = retanguloPainel(m);
  const polys = project.layout.map((inst) => {
    const pc = byId[inst.pieceId];
    return pc ? placedWindow(pc, inst) : [];
  });
  project.layout.forEach((inst, i) => {
    if (!polys[i].length) return;
    const b = bbox(polys[i]);
    const lim = { x0: m.margem, y0: m.margem, x1: m.areaX - m.margem, y1: m.areaY - m.margem - (m.faixaBarra || 0) };
    const tol = 0.15;
    if (b.x0 < lim.x0 - tol || b.y0 < lim.y0 - tol || b.x1 > lim.x1 + tol || b.y1 > lim.y1 + tol) probs[inst.id] = 'fora da área';
    if (P) {
      let pts = [];
      try { pts = seamStitches(byId[inst.pieceId]).flatMap((q) => transformPts(q.stitches, inst)); } catch { /* sem costura */ }
      if (pts.length) {
        const sb = bbox([pts]);
        if (sb.x0 < P.x0 - 0.05 || sb.x1 > P.x1 + 0.05 || sb.y0 < P.y0 - 0.05 || sb.y1 > P.y1 + 0.05) probs[inst.id] = probs[inst.id] || 'passa do limite de área do painel (daria M-111 na máquina)';
      }
    }
    for (let j = 0; j < i; j++) {
      if (!polys[j].length) continue;
      const a = offsetPolygon(polys[i][0], m.espacoJanelas / 2, false);
      const c = offsetPolygon(polys[j][0], m.espacoJanelas / 2, false);
      if (intersectionArea(a, c) > 0.05) {
        probs[inst.id] = probs[inst.id] || 'perto demais de outra peça';
        probs[project.layout[j].id] = probs[project.layout[j].id] || 'perto demais de outra peça';
      }
    }
  });
  return probs;
}

// Gera os comandos. Coordenadas finais em mm relativas à origem, Y para cima (Y = afastando do operador).
export function buildProgram(project) {
  const m = { ...DEFAULT_MACHINE, ...project.machine };
  const byId = Object.fromEntries(project.pieces.map((p) => [p.id, p]));
  const avisos = [];
  // costuras por peça posicionada
  const groups = project.layout.map((inst) => {
    const pc = byId[inst.pieceId];
    if (!pc) return null;
    const seams = seamStitches(pc).filter((q) => q.stitches.length > 1)
      .map((q) => ({ ...q, stitches: transformPts(q.stitches, inst), inst }));
    return { inst, seams };
  });
  const semCostura = groups.filter((g) => g && !g.seams.length).map((g) => g.inst.rotulo || '');
  if (semCostura.length) avisos.push(`Peça(s) ${semCostura.join(', ')} sem nenhum trecho de costura: a máquina não costura nada nela(s). Se foi sem querer, use "Volta inteira" ou "Desfazer" em Peças e costura.`);
  groups.splice(0, groups.length, ...groups.filter((g) => g && g.seams.length));

  // ordem: vizinho mais próximo a partir da origem (por peça, depois por costura)
  const origin = [m.origemX, m.origemY];
  let cur = origin;
  const order = [];
  const pend = groups.slice();
  while (pend.length) {
    let bi = 0, bd = Infinity;
    pend.forEach((g, i) => g.seams.forEach((q) => { const d = dist(cur, q.stitches[0]); if (d < bd) { bd = d; bi = i; } }));
    const g = pend.splice(bi, 1)[0];
    const ss = g.seams.slice();
    while (ss.length) {
      let si = 0, sd = Infinity;
      ss.forEach((q, i) => { const d = dist(cur, q.stitches[0]); if (d < sd) { sd = d; si = i; } });
      const q = ss.splice(si, 1)[0];
      order.push(q);
      cur = q.stitches[q.stitches.length - 1];
    }
  }

  const cmds = [];
  const rel = ([x, y]) => ({ x: x - m.origemX, y: y - m.origemY });
  let nPts = 0, nCortes = 0, saltoMm = 0, maiorPonto = 0, menorPonto = Infinity;
  const curtos = new Set();
  let pos = origin;
  order.forEach((q, k) => {
    saltoMm += dist(pos, q.stitches[0]);
    cmds.push({ t: 'jump', ...rel(q.stitches[0]), seam: k });
    for (let i = 1; i < q.stitches.length; i++) {
      const d = dist(q.stitches[i - 1], q.stitches[i]);
      if (d > 0.05) { maiorPonto = Math.max(maiorPonto, d); menorPonto = Math.min(menorPonto, d); if (d < m.pontoMin) curtos.add(q.inst.rotulo || '?'); }
      cmds.push({ t: 'stitch', ...rel(q.stitches[i]), seam: k });
      nPts++;
    }
    cmds.push({ t: 'trim', seam: k });
    nCortes++;
    pos = q.stitches[q.stitches.length - 1];
  });
  if (m.voltarOrigem && order.length) { saltoMm += dist(pos, origin); cmds.push({ t: 'jump', x: 0, y: 0 }); }
  cmds.push({ t: 'end' });

  if (maiorPonto > m.passoMax) avisos.push(`Há pontos de ${maiorPonto.toFixed(1)} mm, acima do máximo de ${m.passoMax} mm. Diminua o comprimento do ponto.`);
  if (menorPonto < m.pontoMin && menorPonto !== Infinity) avisos.push(`Peça ${[...curtos].join(', ')}: há pontos de ${menorPonto.toFixed(2)} mm, abaixo do mínimo de ${m.pontoMin} mm (risco de picotar o couro). Eles aparecem em vermelho na aba Peças e costura. Causa comum: arremate com ponto curto ou detalhe muito pequeno no desenho.`);
  const probs = checkLayout(project);
  // regra da agulha: ponto fora da peça ou colado na borda = agulha bate no gabarito (bloqueia o DST)
  const folga = m.folgaAgulha ?? 0.8;
  const perigo = {};
  project.layout.forEach((inst) => {
    const pc = byId[inst.pieceId];
    if (!pc) return;
    if (!(pc.id in perigo)) { try { perigo[pc.id] = pontosPerigosos(pc, folga); } catch { perigo[pc.id] = []; } }
    const pp = perigo[pc.id];
    if (pp.length) {
      const pior = Math.min(...pp.map((q) => q.d));
      const msg = pior < 0
        ? `${pp.length} ponto(s) FORA da peça (até ${(-pior).toFixed(1)} mm para fora): a agulha bate no gabarito e quebra. Corrija em Peças e costura (pontos laranja)`
        : `${pp.length} ponto(s) a ${pior.toFixed(1)} mm da borda, menos que a folga mínima da agulha de ${folga} mm: risco de bater no gabarito. Aumente a distância da borda ou diminua o arremate`;
      probs[inst.id] = probs[inst.id] ? probs[inst.id] + '; ' + msg : msg;
    }
  });
  Object.entries(probs).forEach(([id, p]) => {
    if (id.startsWith('_')) return;
    const inst = project.layout.find((x) => x.id === id);
    avisos.push(`Peça ${inst?.rotulo || ''}: ${p}.`);
  });
  const P = retanguloPainel(m);
  if (P) {
    const pts = cmds.filter((c) => c.t === 'stitch' || c.t === 'jump').map((c) => [c.x + m.origemX, c.y + m.origemY]);
    if (pts.length) {
      const b = bbox([pts]);
      if (b.x0 < P.x0 - 0.05 || b.x1 > P.x1 + 0.05 || b.y0 < P.y0 - 0.05 || b.y1 > P.y1 + 0.05) {
        probs._painel = 'o programa passa do limite de área do painel';
        avisos.push('O programa passa do limite de área que o painel aceita (retângulo vermelho na Mesa). Na máquina daria M-111. Aproxime as peças da origem ou gire.');
      }
    }
  }
  const minutos = nPts / m.ppm + saltoMm / 1000 / 0.3 / 60 + nCortes * 1.2 / 60;
  return {
    cmds, order, avisos, probs,
    stats: { pontos: nPts, costuras: order.length, cortes: nCortes, pecas: groups.length, saltoMm, maiorPonto, menorPonto: menorPonto === Infinity ? 0 : menorPonto, segundos: minutos * 60 },
  };
}
