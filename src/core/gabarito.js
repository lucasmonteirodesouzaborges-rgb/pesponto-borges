// Gera o desenho de corte do gabarito (DXF) a partir da mesa: placas, janelas, rasgos, furos e gravações.
import ClipperLib from 'clipper-lib';
import { transformPts, bbox, area, offsetPolygon } from './geom.js';
import { seamPaths, seamStitches, DEFAULT_SEAM } from './stitches.js';
import { placedWindow, DEFAULT_MACHINE, placaDaMaquina, buildProgram } from './program.js';
import { writeDXF } from './dxfExport.js';

const S = 1000;
const toC = (p) => p.map(([x, y]) => ({ X: Math.round(x * S), Y: Math.round(y * S) }));
const fromC = (p) => p.map((q) => [q.X / S, q.Y / S]);

export { DEFAULT_PLACA } from './program.js';

export const DEFAULT_OPC = {
  camadas: 1,          // 1 = só a placa com a janela (peça encaixada na pressão); 3 = base + encaixe + tampa; 2 = base com rebaixo + tampa
  corte: 'router',     // 'router' | 'laser'
  material: 'acrilico',// 'acrilico' | 'policarbonato'
  fresa: 3,            // diâmetro da fresa (router), mm
  rasgoAgulha: 3,      // largura do rasgo da base, por onde a agulha passa, mm
  folgaCalcador: 0.5,  // folga de cada lado do calcador no rasgo da tampa, mm
  compLaser: 0.08,     // laser: metade da largura do feixe; a janela é desenhada menor e a placa maior isso, mm
  dedo: true,          // meia-lua na borda da janela para tirar a peça com o dedo
  raioDedo: 6,         // raio da meia-lua, mm
  prolongaRasgo: 3,    // o rasgo passa do começo e do fim da costura esta medida (o calcador precisa de espaço), mm
  entreRasgos: 3,      // material mínimo entre dois rasgos; mais perto que isso, viram um rasgo só, mm
  lixa: true,          // desenha (camada LIXA) onde colar as tiras de lixa dos dois lados do rasgo
  larguraLixa: 4,      // largura da tira de lixa, mm
};

// janela com a compensação do laser (o feixe queima metade da largura para cada lado da linha)
function compensar(polys, d) {
  if (!d) return polys;
  return polys.flatMap((p) => { const r = offsetPolygon(p, d); return r.length ? r : [p]; });
}
// meia-lua para o dedo: no ponto da borda da janela mais longe da costura, de preferência do lado da frente
function meiaLua(janela, costuras, raio, lim = null) {
  const pts = [];
  for (let i = 0; i < janela.length; i++) {
    const a = janela[i], b = janela[(i + 1) % janela.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(L / 1));
    for (let k = 0; k < n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  const bb = bbox([janela]);
  // quinas da janela: onde a borda muda mais de 30° de direção num trecho de ±2 mm (tremor do scanner não conta)
  const n = pts.length, K = 2;
  const quinas = pts.filter((v, i) => {
    const a = pts[(i - K + n) % n], c = pts[(i + K) % n];
    const u = [v[0] - a[0], v[1] - a[1]], w = [c[0] - v[0], c[1] - v[1]];
    const cs = (u[0] * w[0] + u[1] * w[1]) / ((Math.hypot(...u) * Math.hypot(...w)) || 1);
    return cs < Math.cos(Math.PI / 6);
  });
  let melhor = null;
  for (const p of pts) {
    // a meia-lua não pode comer a borda mínima da placa
    if (lim && (p[0] - raio < lim.x0 || p[0] + raio > lim.x1 || p[1] - raio < lim.y0 || p[1] + raio > lim.y1)) continue;
    if (quinas.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < raio + 1.5)) continue;
    let dc = Infinity;
    for (const q of costuras) dc = Math.min(dc, Math.hypot(p[0] - q[0], p[1] - q[1]));
    const frente = 1 - (p[1] - bb.y0) / (bb.h || 1);
    const nota = Math.min(dc, raio + 4) * 10 + frente * 5; // 1º longe da costura, 2º do lado da frente
    if (!melhor || nota > melhor.nota) melhor = { p, nota, dc };
  }
  return melhor;
}
function uniaoCom(janela, circ) {
  const c = new ClipperLib.Clipper();
  c.AddPaths([toC(janela), toC(circ)], ClipperLib.PolyType.ptSubject, true);
  const out = new ClipperLib.Paths();
  c.Execute(ClipperLib.ClipType.ctUnion, out, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
  const r = out.map(fromC).filter((p) => Math.abs(area(p)) > 1);
  return r.length ? r.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a)) : janela;
}

function retArred(x0, y0, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  const pts = [];
  const canto = (cx, cy, a0) => { for (let k = 0; k <= 6; k++) { const a = a0 + (Math.PI / 2) * (k / 6); pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  if (!r) return [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];
  canto(x0 + w - r, y0 + r, -Math.PI / 2); canto(x0 + w - r, y0 + h - r, 0); canto(x0 + r, y0 + h - r, Math.PI / 2); canto(x0 + r, y0 + r, Math.PI);
  return pts;
}

function circulo(cx, cy, d) {
  return Array.from({ length: 36 }, (_, k) => { const a = (k / 36) * 2 * Math.PI; return [cx + (d / 2) * Math.cos(a), cy + (d / 2) * Math.sin(a)]; });
}

// costura aberta: estica as pontas em linha reta (o rasgo passa do começo e do fim)
function prolongar(pts, d) {
  if (!d || pts.length < 2) return pts;
  const ext = (a, b) => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + ((a[0] - b[0]) / L) * d, a[1] + ((a[1] - b[1]) / L) * d]; };
  // direção tirada a ~1 mm da ponta (ignora pontinho do arremate)
  const viz = (arr) => arr.find((q) => Math.hypot(q[0] - arr[0][0], q[1] - arr[0][1]) > 1) || arr[1];
  const r = pts.slice().reverse();
  return [ext(pts[0], viz(pts)), ...pts, ext(r[0], viz(r))];
}
// faixa de largura "larg" em volta de um caminho (rasgo)
function faixa(paths, larg, prolonga = 0) {
  const co = new ClipperLib.ClipperOffset(2, 0.02 * S);
  for (const p of paths) co.AddPath(toC(p.closed ? p.pts : prolongar(p.pts, prolonga)), ClipperLib.JoinType.jtRound, p.closed ? ClipperLib.EndType.etClosedLine : ClipperLib.EndType.etOpenRound);
  const out = new ClipperLib.Paths();
  co.Execute(out, (larg / 2) * S);
  return out.map(fromC);
}

// rasgos que ficariam com menos de "m" mm de material entre eles viram um rasgo só (tira fina quebra e prende a linha)
function juntarPerto(polys, m) {
  if (!m) return polys;
  const co = new ClipperLib.ClipperOffset(2, 0.02 * S);
  co.AddPaths(polys.map(toC), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon);
  const a = new ClipperLib.Paths(); co.Execute(a, (m / 2) * S);
  const co2 = new ClipperLib.ClipperOffset(2, 0.02 * S);
  co2.AddPaths(a, ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon);
  const b = new ClipperLib.Paths(); co2.Execute(b, (-m / 2) * S);
  return b.map(fromC);
}
// contorno de fora de uma faixa em volta dos rasgos (onde vai a lixa)
function emVolta(polys, d) {
  const co = new ClipperLib.ClipperOffset(2, 0.02 * S);
  co.AddPaths(polys.map(toC), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon);
  const out = new ClipperLib.Paths(); co.Execute(out, d * S);
  return out.map(fromC);
}

function uniao(polys) {
  const c = new ClipperLib.Clipper();
  c.AddPaths(polys.map(toC), ClipperLib.PolyType.ptSubject, true);
  const out = new ClipperLib.Paths();
  c.Execute(ClipperLib.ClipType.ctUnion, out, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
  return out.map(fromC);
}

function diferenca(a, b) {
  const c = new ClipperLib.Clipper();
  c.AddPaths(a.map(toC), ClipperLib.PolyType.ptSubject, true);
  c.AddPaths(b.map(toC), ClipperLib.PolyType.ptClip, true);
  const out = new ClipperLib.Paths();
  c.Execute(ClipperLib.ClipType.ctDifference, out, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
  // conta só as partes sólidas (contornos externos; furos têm orientação contrária)
  return out.filter((p) => ClipperLib.Clipper.Orientation(p) && Math.abs(ClipperLib.Clipper.Area(p)) > 4 * S * S).length;
}

export function lerFuros(txt) {
  return String(txt || '').split(/\n|\|/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const [x, y, d] = l.replace(/,/g, '.').split(/[;\s]+/).map(Number);
    return { x, y, d };
  }).filter((f) => f.x >= 0 && f.y >= 0 && f.d > 0);
}

export function gerarGabarito(project, opcoes = {}) {
  const m = { ...DEFAULT_MACHINE, ...project.machine };
  const pl = placaDaMaquina(m); // placa = rebaixo da máquina; x0,y0 = canto esquerdo-frente do rebaixo na mesa
  const o = { ...DEFAULT_OPC, ...opcoes };
  const avisos = [];
  if (!pl.cadastrada) avisos.push('Medidas do rebaixo da máquina ainda não cadastradas (aba Máquina > Placa do gabarito). A placa saiu com tamanho provisório: NÃO corte o acrílico com este arquivo; serve só para corte de prova (papelão, MDF).');
  if (o.material === 'policarbonato' && o.corte === 'laser') throw new Error('Policarbonato não pode ser cortado no laser: queima, amarela a borda e solta fumaça tóxica. Use a router, ou troque para acrílico.');
  const diamCalc = m.diamCalcador || 0;
  if (!diamCalc) avisos.push('Diâmetro do calcador não informado: usei 6 mm para o rasgo da tampa. Meça e preencha na calibração da máquina.');
  const rasgoTampa = (diamCalc || 6) + 2 * o.folgaCalcador;
  if (o.corte === 'router' && o.rasgoAgulha < o.fresa) avisos.push(`O rasgo da agulha (${o.rasgoAgulha} mm) é mais estreito que a fresa (${o.fresa} mm): use fresa menor ou aumente o rasgo.`);

  const byId = Object.fromEntries(project.pieces.map((p) => [p.id, p]));
  const mv = (pts) => pts.map(([x, y]) => [x - pl.x0, y - pl.y0]); // mesa -> placa (canto esquerdo-frente do rebaixo = 0,0)
  // pontos como a máquina vai costurar (já com as edições do editor de pontos: mover, não costurar)
  let prog = null;
  try { prog = buildProgram(project); } catch { prog = null; }
  const partesDe = (instId) => (prog?.order || []).filter((q) => q.inst.id === instId);
  const pecas = project.layout.filter((l) => byId[l.pieceId]).map((inst) => {
    const pc = byId[inst.pieceId];
    const costuras = seamPaths(pc).map((q) => ({ pts: mv(transformPts(q.pts, inst)), closed: q.closed }));
    let janela = placedWindow(pc, inst).map(mv);
    let dedoAviso = null;
    if (o.dedo && o.camadas === 1 && janela.length) {
      let pontos = [];
      const partes = partesDe(inst.id);
      if (partes.length) pontos = partes.flatMap((q) => mv(q.stitches));
      else try { pontos = seamStitches(pc).flatMap((q) => mv(transformPts(q.stitches, inst))); } catch { /* sem costura */ }
      const bm = pl.bordaMin;
      const ml = meiaLua(janela[0], pontos, o.raioDedo, { x0: bm, y0: bm, x1: pl.largura - bm, y1: pl.altura - bm });
      if (!ml) dedoAviso = `${inst.rotulo}: não coube a meia-lua do dedo sem comer a borda da placa. Afaste a peça da borda na Mesa ou desligue a meia-lua.`;
      if (ml) {
        janela = [uniaoCom(janela[0], circulo(ml.p[0], ml.p[1], 2 * o.raioDedo)), ...janela.slice(1)];
        if (ml.dc < o.raioDedo + 2) dedoAviso = `${inst.rotulo}: a costura passa a ${ml.dc.toFixed(1)} mm da meia-lua do dedo (o calcador pode afundar ali). Apague um trecho de costura perto da borda da frente para a meia-lua ficar longe, ou desligue a meia-lua.`;
      }
    }
    if (o.corte === 'laser') janela = compensar(janela, -(o.compLaser || 0));
    // caminho dos rasgos = caminho real da agulha (com as edições); sem programa, usa a costura desenhada
    const partes = partesDe(inst.id);
    const caminhoAgulha = partes.length ? partes.map((q) => ({ pts: mv(q.stitches), closed: false })) : costuras;
    return { inst, janela, costuras, caminhoAgulha, dedoAviso };
  });
  if (!pecas.length) throw new Error('Não há peças na mesa.');

  // placa um pouco menor que o rebaixo (folga por lado) para entrar justa
  // placa um pouco menor que o rebaixo (folga por lado) para entrar justa; no laser, o feixe come a borda: desenha maior
  const f = (pl.folga || 0) - (o.corte === 'laser' ? (o.compLaser || 0) : 0);
  const contorno = retArred(f, f, pl.largura - 2 * f, pl.altura - 2 * f, Math.max(0, pl.raioCanto - f));
  pecas.forEach((p) => { if (p.dedoAviso) avisos.push(p.dedoAviso); });
  const furos = lerFuros(pl.furos).map((f) => circulo(f.x, f.y, f.d));
  const janelas = pecas.flatMap((p) => p.janela);
  const todasCostura = pecas.flatMap((p) => p.costuras);
  const todasAgulha = pecas.flatMap((p) => p.caminhoAgulha);
  const rasgoT = juntarPerto(uniao(faixa(todasAgulha, rasgoTampa, o.prolongaRasgo)), o.entreRasgos);
  const rasgoB = juntarPerto(uniao(faixa(todasAgulha, o.rasgoAgulha, o.prolongaRasgo)), o.entreRasgos);
  const lixa = o.lixa && o.camadas !== 1 ? emVolta(rasgoT, o.larguraLixa) : [];

  // ilhas soltas na tampa (costura que fecha a volta) - só existe tampa nas montagens de 2 e 3 placas
  const partes = o.camadas === 1 ? 1 : diferenca([contorno], rasgoT);
  if (o.camadas === 1) {
    const dMin = Math.min(...pecas.map((p) => { const pc = byId[p.inst.pieceId]; return pc.seam?.modo === 'dxf' ? Infinity : (pc.seam?.distBorda ?? 1.5); }));
    const raio = (diamCalc || 6) / 2;
    if (dMin < raio) avisos.push(`Placa única: a costura fica a ${dMin} mm da borda e o calcador tem raio de ${raio} mm, então o calcador passa por cima da borda da janela. Use placa com espessura igual ou um pouco MENOR que a do couro, para o calcador não bater nem levantar a peça.`);
    if (pecas.some((p) => (byId[p.inst.pieceId].seam?.folgaJanela ?? 0) > 0.3)) avisos.push('Encaixe na pressão: a janela está mais de 0,3 mm maior que a peça. Confira com a prova de encaixe se a peça não fica solta.');
  }
  if (partes > 1) avisos.push(`A tampa ficou dividida em ${partes} partes: há costura fechando a volta inteira, e o miolo da tampa fica solto. Deixe um trecho sem costura (ponte) em cada peça, ou prenda o miolo com fita/colado na camada de baixo.`);

  // conferências de material entre recortes
  const bbA = bbox(o.camadas === 1 ? janelas : janelas.concat(rasgoT));
  const bm = pl.bordaMin;
  if (bbA.x0 < bm - 0.05 || bbA.y0 < bm - 0.05 || bbA.x1 > pl.largura - bm + 0.05 || bbA.y1 > pl.altura - bm + 0.05) avisos.push(`Alguma janela fica a menos de ${bm} mm da borda da placa (ou fora dela): a placa quebra ou a peça não fica no rebaixo. Arraste a peça para dentro do contorno da placa na Mesa.`);
  if (pl.espessura) avisos.push(`Cortar em chapa de ${pl.espessura} mm (profundidade do rebaixo). Se o couro for mais fino que isso, o calcador apoia na placa e não prende a peça: use chapa mais fina ou calço por baixo.`);

  // textos e marcas para gravar
  const gravar = [];
  const textos = [];
  const ox = pl.agulhaX, oy = pl.agulhaY;
  gravar.push({ pts: [[ox - 4, oy], [ox + 4, oy]] }, { pts: [[ox, oy - 4], [ox, oy + 4]] });
  pecas.forEach((p) => { const b = bbox(p.janela); textos.push({ x: b.x0, y: Math.min(b.y1 + 1.5, pl.altura - 4), h: 3, txt: p.inst.rotulo }); });
  textos.push({ x: 4, y: pl.altura - 4.5, h: 3, txt: `PROG ${project.numero || '101'} ${project.nome || ''}`.trim() });
  textos.push({ x: pl.largura / 2 - 7, y: 1.5, h: 3, txt: 'FRENTE' });

  // monta as placas lado a lado no mesmo arquivo
  const camadas = o.camadas === 1
    ? [['GABARITO', { corte: [...furos, ...janelas], gravar: true }]]
    : o.camadas === 2
    ? [['TAMPA', { corte: [...furos, ...rasgoT], gravar: true, lixa }], ['BASE_COM_REBAIXO', { corte: [...furos, ...rasgoB], rebaixo: janelas, lixa: o.lixa ? emVolta(rasgoB, o.larguraLixa) : [] }]]
    : [['TAMPA', { corte: [...furos, ...rasgoT], gravar: true, lixa }], ['ENCAIXE', { corte: [...furos, ...janelas] }], ['BASE', { corte: [...furos, ...rasgoB], lixa: o.lixa ? emVolta(rasgoB, o.larguraLixa) : [] }]];
  // camadas separadas por tipo de corte: o programa da router/laser recebe "por dentro" e "por fora" prontos.
  // Ordem no arquivo: gravação, recortes de dentro e, por último, o contorno da placa (a placa só se solta no fim).
  const linhas = { GRAVAR: [], REBAIXO: [], CORTE_DENTRO: [], CORTE_FORA: [], LIXA: [], REFERENCIA: [] };
  const txts = [];
  camadas.forEach(([nome, c], i) => {
    const dx = i * (pl.largura + 15);
    const sh = (pts) => pts.map(([x, y]) => [x + dx, y]);
    c.corte.forEach((p) => linhas.CORTE_DENTRO.push({ pts: sh(p), closed: true }));
    linhas.CORTE_FORA.push({ pts: sh(contorno), closed: true });
    (c.lixa || []).forEach((p) => linhas.LIXA.push({ pts: sh(p), closed: true }));
    (c.rebaixo || []).forEach((p) => linhas.REBAIXO.push({ pts: sh(p), closed: true }));
    if (c.gravar) {
      gravar.forEach((g) => linhas.GRAVAR.push({ pts: sh(g.pts), closed: false }));
      // rótulos de peça: na placa única ficam fora da janela (em cima dela não dá para gravar)
      textos.forEach((t) => txts.push({ layer: 'GRAVAR', ...t, x: t.x + dx }));
      todasAgulha.forEach((q) => linhas.REFERENCIA.push({ pts: sh(q.pts), closed: q.closed }));
    }
    txts.push({ layer: 'REFERENCIA', x: dx, y: -8, h: 5, txt: `${nome} - ${o.material} - ${o.corte}` });
  });
  if (!linhas.REBAIXO.length) delete linhas.REBAIXO;
  if (!linhas.LIXA.length) delete linhas.LIXA;
  const dxf = writeDXF({ linhas, textos: txts });
  const resumo = {
    placas: camadas.map(([n]) => n), largura: pl.largura, altura: pl.altura, rasgoTampa, rasgoAgulha: o.rasgoAgulha,
    janelas: janelas.length, furos: furos.length, partesTampa: partes,
  };
  return { dxf, avisos, resumo };
}

// Teste de posição da placa: placa com 5 furos-alvo + programa que desce a agulha uma vez em cada alvo.
// Com papel por cima da placa, o furo da agulha no papel mostra se a placa está no lugar certo.
export function testePosicaoPlaca(machine) {
  const m = { ...DEFAULT_MACHINE, ...machine };
  const pl = placaDaMaquina(m);
  const dentro = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const b = pl.bordaMin + 5;
  const alvos = [[pl.agulhaX, pl.agulhaY]];
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) alvos.push([dentro(pl.agulhaX + sx * 40, b, pl.largura - b), dentro(pl.agulhaY + sy * 30, b, pl.altura - b)]);
  const f = pl.folga || 0;
  const linhas = { GRAVAR: [], CORTE_DENTRO: [], CORTE_FORA: [{ pts: retArred(f, f, pl.largura - 2 * f, pl.altura - 2 * f, Math.max(0, pl.raioCanto - f)), closed: true }] };
  alvos.forEach(([x, y]) => {
    linhas.CORTE_DENTRO.push({ pts: circulo(x, y, 3), closed: true });
    linhas.GRAVAR.push({ pts: circulo(x, y, 6), closed: true }, { pts: circulo(x, y, 10), closed: true });
    linhas.GRAVAR.push({ pts: [[x - 7, y], [x + 7, y]], closed: false }, { pts: [[x, y - 7], [x, y + 7]], closed: false });
  });
  lerFuros(pl.furos).forEach((h) => linhas.CORTE_DENTRO.push({ pts: circulo(h.x, h.y, h.d), closed: true }));
  const textos = [
    { layer: 'GRAVAR', x: 4, y: pl.altura - 4.5, h: 3, txt: 'TESTE DE POSICAO - TPLACA' },
    { layer: 'GRAVAR', x: pl.largura / 2 - 7, y: 1.5, h: 3, txt: 'FRENTE' },
  ];
  const dxf = writeDXF({ linhas, textos });
  const cmds = [];
  alvos.forEach(([x, y]) => {
    const rx = x - pl.agulhaX, ry = y - pl.agulhaY;
    // 2 pontos de 0,3 mm (vai e volta): ponto de tamanho zero pode ser ignorado pelo painel e a agulha não desce
    cmds.push({ t: 'jump', x: rx, y: ry }, { t: 'stitch', x: rx + 0.3, y: ry }, { t: 'stitch', x: rx, y: ry }, { t: 'trim' });
  });
  cmds.push({ t: 'jump', x: 0, y: 0 }, { t: 'end' });
  return { dxf, cmds, alvos };
}

// Prova de encaixe: 3 janelas da mesma peça com folgas diferentes, cada uma num quadro, para cortar em
// papelão/MDF/acrílico e ver qual prende melhor. Gravado em cima de cada uma: a folga dela.
export function gerarProva(project, pieceId, opcoes = {}, passo = 0.1) {
  const o = { ...DEFAULT_OPC, ...opcoes };
  const pc = project.pieces.find((p) => p.id === pieceId);
  if (!pc) throw new Error('Escolha uma peça.');
  const inst = project.layout.find((l) => l.pieceId === pieceId) || { x: 0, y: 0, rot: 0, mirror: false };
  const base = { ...DEFAULT_SEAM, ...pc.seam }.folgaJanela || 0;
  const folgas = [base - passo, base, base + passo].map((v) => Math.round(v * 100) / 100);
  const linhas = { GRAVAR: [], CORTE_DENTRO: [], CORTE_FORA: [] };
  const textos = [];
  let x = 0;
  folgas.forEach((fj) => {
    const p2 = { ...pc, seam: { ...pc.seam, folgaJanela: fj } };
    let jan = placedWindow(p2, { ...inst, x: 0, y: 0 });
    const b0 = bbox(jan);
    jan = jan.map((q) => q.map(([a, c]) => [a - b0.x0 + x + 12, c - b0.y0 + 12]));
    if (o.dedo) {
      let pontos = [];
      try { pontos = seamStitches(p2).flatMap((q) => transformPts(q.stitches, { ...inst, x: 0, y: 0 }).map(([a, c]) => [a - b0.x0 + x + 12, c - b0.y0 + 12])); } catch { /* */ }
      const ml = meiaLua(jan[0], pontos, o.raioDedo);
      if (ml) jan = [uniaoCom(jan[0], circulo(ml.p[0], ml.p[1], 2 * o.raioDedo)), ...jan.slice(1)];
    }
    if (o.corte === 'laser') jan = compensar(jan, -(o.compLaser || 0));
    const w = b0.w + 24, h = b0.h + 30;
    const c = o.corte === 'laser' ? (o.compLaser || 0) : 0;
    linhas.CORTE_FORA.push({ pts: retArred(x - c, -c, w + 2 * c, h + 2 * c, 3), closed: true });
    jan.forEach((q) => linhas.CORTE_DENTRO.push({ pts: q, closed: true }));
    const rot = fj === 0 ? '0' : (fj > 0 ? '+' : '') + String(fj).replace('.', ',');
    textos.push({ layer: 'GRAVAR', x: x + 4, y: h - 8, h: 5, txt: `FOLGA ${rot}` });
    x += w + 5;
  });
  textos.push({ layer: 'GRAVAR', x: 0, y: -8, h: 3.5, txt: `PROVA ${pc.nome || ''} - ${o.corte}`.trim() });
  return { dxf: writeDXF({ linhas, textos }), folgas };
}
