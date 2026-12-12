// Monta o programa de costura a partir da mesa (peças posicionadas) e confere tudo.
import { bbox, dist, intersectionArea, offsetPolygon, transformPts } from './geom.js';
import { seamStitches, DEFAULT_SEAM, limitesAgulha, folgaDoPonto } from './stitches.js';
import { aplicarNaCostura } from './edicao.js';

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
  lentoAuto: true,       // sugerir trechos para costurar devagar (cantos e curvas fechadas), para ajustar no painel
  velLenta: 1200,        // velocidade sugerida nesses trechos, pontos por minuto
  cantoLento: 35,        // a partir desta mudança de direção é canto (graus)
  raioLento: 8,          // curva com raio menor que isto é curva fechada, mm
};

// Placa do gabarito = encaixe de acrílico que entra justo no REBAIXO do quadro da máquina.
export const DEFAULT_PLACA = {
  cadastrada: false, // vira true quando as medidas do rebaixo forem conferidas
  largura: 200,      // largura do rebaixo (esquerda-direita), mm
  altura: 150,       // profundidade do rebaixo (frente-fundo), mm
  raioCanto: 10,     // raio dos cantos do rebaixo, mm
  espessura: 3,      // profundidade do rebaixo = espessura da chapa, mm
  agulhaX: 100,      // máquina na origem: da borda ESQUERDA do rebaixo até a agulha, mm
  agulhaY: 50,       // máquina na origem: da borda da FRENTE do rebaixo até a agulha, mm
  folga: 0.1,        // a placa sai menor que o rebaixo esta medida em cada lado (encaixe justo), mm
  bordaMin: 6,       // material mínimo entre a janela e a borda da placa, mm
  furos: '',         // "x;y;diâmetro" por linha (pinos/parafusos), medidos do canto esquerdo-frente do rebaixo
};
// placa com a posição na mesa (x0,y0 = canto esquerdo-frente do rebaixo; mesmo sistema da área de costura)
export function placaDaMaquina(machine) {
  const m = { ...DEFAULT_MACHINE, ...machine };
  const salvo = m.placa && m.placa.agulhaX !== undefined ? m.placa : {}; // modelo antigo (placa da área toda) é descartado
  const pl = { ...DEFAULT_PLACA, ...salvo };
  const x0 = m.origemX - pl.agulhaX, y0 = m.origemY - pl.agulhaY;
  return { ...pl, x0, y0, x1: x0 + pl.largura, y1: y0 + pl.altura };
}
// onde as JANELAS podem ficar: dentro da placa, com a borda mínima, e dentro da área da máquina
export function areaUtil(machine) {
  const m = { ...DEFAULT_MACHINE, ...machine };
  const a = { x0: m.margem, y0: m.margem, x1: m.areaX - m.margem, y1: m.areaY - m.margem - (m.faixaBarra || 0) };
  const pl = placaDaMaquina(m);
  if (!pl.cadastrada) return a;
  const b = pl.bordaMin + (pl.folga || 0);
  return { x0: Math.max(a.x0, pl.x0 + b), y0: Math.max(a.y0, pl.y0 + b), x1: Math.min(a.x1, pl.x1 - b), y1: Math.min(a.y1, pl.y1 - b) };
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
  const polys = project.layout.map((inst) => {
    const pc = byId[inst.pieceId];
    return pc ? placedWindow(pc, inst) : [];
  });
  project.layout.forEach((inst, i) => {
    if (!polys[i].length) return;
    const b = bbox(polys[i]);
    const lim = areaUtil(m);
    const tol = 0.15;
    if (b.x0 < lim.x0 - tol || b.y0 < lim.y0 - tol || b.x1 > lim.x1 + tol || b.y1 > lim.y1 + tol) probs[inst.id] = placaDaMaquina(m).cadastrada ? 'fora da placa do gabarito (ou sem a borda mínima)' : 'fora da área';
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
    const seams = seamStitches(pc).map((q, idx) => ({ ...q, idx })).filter((q) => q.stitches.length > 1)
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

  // edições do editor de pontos (velocidade, não costurar, mover): cada costura pode virar mais de uma parte
  const ordem = [];
  let nDesat = 0;
  order.forEach((q) => {
    const r = aplicarNaCostura(q, project.edicoes);
    nDesat += r.desatualizadas.length;
    r.partes.forEach((pt, parte) => ordem.push({ ...q, stitches: pt.stitches, orig: pt.orig, vel: pt.vel, parte, movidos: r.movidos, nOrig: q.stitches.length, original: q.stitches }));
  });
  if (nDesat) avisos.push(`${nDesat} edição(ões) do editor de pontos ficaram desatualizadas porque a costura mudou depois (ponto, distância, trecho ou peça) e NÃO foram aplicadas. Refaça em "Editar pontos".`);
  order.splice(0, order.length, ...ordem);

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
      cmds.push({ t: 'stitch', ...rel(q.stitches[i]), seam: k, vel: q.vel?.[i] ?? null });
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
  // (confere o ponto como vai ser costurado, já com as edições do editor)
  const folga = m.folgaAgulha ?? 0.8;
  const limites = {};
  const ruins = {};
  order.forEach((q) => {
    const inst = q.inst, pc = byId[inst.pieceId];
    if (!pc) return;
    if (!limites[inst.id]) { const l = limitesAgulha(pc); limites[inst.id] = { jan: transformPts(l.jan, inst), furos: l.furos.map((f) => transformPts(f, inst)) }; }
    const r = ruins[inst.id] || (ruins[inst.id] = { n: 0, pior: Infinity, movidos: 0 });
    q.stitches.forEach((p, i) => {
      const d = folgaDoPonto(limites[inst.id], p);
      if (d < folga - 1e-6) { r.n++; r.pior = Math.min(r.pior, d); if (q.movidos?.includes(q.orig?.[i])) r.movidos++; }
    });
  });
  // gabarito de 2 ou 3 placas: o rasgo acompanha o ponto movido; se o gabarito já foi cortado, ele não serve mais
  const camadas = project.gabarito?.camadas || 1;
  if (camadas > 1) {
    const meio = (project.gabarito?.rasgoAgulha ?? 3) / 2;
    let fora = 0, maior = 0;
    const visto = new Set();
    order.forEach((q) => {
      if (!q.movidos?.length || !q.original) return;
      q.stitches.forEach((p, i) => {
        const o = q.orig?.[i];
        const chave = q.inst.id + ':' + q.idx + ':' + o;
        if (!q.movidos.includes(o) || visto.has(chave)) return;
        visto.add(chave);
        let d = Infinity;
        for (let j = 1; j < q.original.length; j++) {
          const a = q.original[j - 1], b = q.original[j], vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1e-12;
          const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2));
          d = Math.min(d, Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy));
        }
        if (d > meio - 0.5) { fora++; maior = Math.max(maior, d); }
      });
    });
    if (fora) avisos.push(`${fora} ponto(s) movido(s) no editor saíram até ${maior.toFixed(1)} mm da costura original: o rasgo do gabarito (${camadas} placas) foi redesenhado para acompanhar. Se o gabarito já estava cortado, corte de novo com o DXF novo, senão a agulha bate no acrílico.`);
  }
  Object.entries(ruins).forEach(([id, r]) => {
    if (!r.n) return;
    const ed = r.movidos ? ` (${r.movidos} deles movido(s) no editor de pontos)` : '';
    const msg = r.pior < 0
      ? `${r.n} ponto(s) FORA da peça (até ${(-r.pior).toFixed(1)} mm para fora)${ed}: a agulha bate no gabarito e quebra. Corrija em Peças e costura (pontos laranja)${r.movidos ? ' ou em Editar pontos' : ''}`
      : `${r.n} ponto(s) a ${r.pior.toFixed(1)} mm da borda${ed}, menos que a folga mínima da agulha de ${folga} mm: risco de bater no gabarito. Aumente a distância da borda ou diminua o arremate${r.movidos ? ', ou desfaça o movimento em Editar pontos' : ''}`;
    probs[id] = probs[id] ? probs[id] + '; ' + msg : msg;
  });
  Object.entries(probs).forEach(([id, p]) => {
    const inst = project.layout.find((x) => x.id === id);
    avisos.push(`Peça ${inst?.rotulo || ''}: ${p}.`);
  });
  const minutos = nPts / m.ppm + saltoMm / 1000 / 0.3 / 60 + nCortes * 1.2 / 60;
  return {
    cmds, order, avisos, probs,
    stats: { pontos: nPts, costuras: order.length, cortes: nCortes, pecas: groups.length, saltoMm, maiorPonto, menorPonto: menorPonto === Infinity ? 0 : menorPonto, segundos: minutos * 60 },
  };
}
