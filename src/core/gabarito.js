// Gera o desenho de corte do gabarito (DXF) a partir da mesa: placas, janelas, rasgos, furos e gravações.
import ClipperLib from 'clipper-lib';
import { transformPts, bbox, area } from './geom.js';
import { seamPaths } from './stitches.js';
import { placedWindow, DEFAULT_MACHINE } from './program.js';
import { writeDXF } from './dxfExport.js';

const S = 1000;
const toC = (p) => p.map(([x, y]) => ({ X: Math.round(x * S), Y: Math.round(y * S) }));
const fromC = (p) => p.map((q) => [q.X / S, q.Y / S]);

export const DEFAULT_PLACA = {
  cadastrada: false,  // vira true quando as medidas da placa padrão forem preenchidas
  largura: 390,       // mm (provisório: área + 20 mm de cada lado)
  altura: 240,
  areaX: 20,          // onde fica o canto esquerdo-frente da área de costura, medido do canto esquerdo-frente da placa
  areaY: 20,
  raioCanto: 5,
  furos: '',          // "x;y;diâmetro" por linha, medidos do canto esquerdo-frente da placa
};

export const DEFAULT_OPC = {
  camadas: 1,          // 1 = só a placa com a janela (peça encaixada na pressão); 3 = base + encaixe + tampa; 2 = base com rebaixo + tampa
  corte: 'router',     // 'router' | 'laser'
  material: 'acrilico',// 'acrilico' | 'policarbonato'
  fresa: 3,            // diâmetro da fresa (router), mm
  rasgoAgulha: 3,      // largura do rasgo da base, por onde a agulha passa, mm
  folgaCalcador: 0.5,  // folga de cada lado do calcador no rasgo da tampa, mm
};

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

// faixa de largura "larg" em volta de um caminho (rasgo)
function faixa(paths, larg) {
  const co = new ClipperLib.ClipperOffset(2, 0.02 * S);
  for (const p of paths) co.AddPath(toC(p.pts), ClipperLib.JoinType.jtRound, p.closed ? ClipperLib.EndType.etClosedLine : ClipperLib.EndType.etOpenRound);
  const out = new ClipperLib.Paths();
  co.Execute(out, (larg / 2) * S);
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
  const pl = { ...DEFAULT_PLACA, largura: m.areaX + 40, altura: m.areaY + 40, ...(m.placa || {}) };
  const o = { ...DEFAULT_OPC, ...opcoes };
  const avisos = [];
  if (!pl.cadastrada) avisos.push('Medidas da placa padrão da máquina ainda não cadastradas (aba Máquina). A placa saiu com tamanho provisório e sem furos de fixação: NÃO corte o material definitivo com este arquivo; serve para corte de prova (papelão, MDF).');
  if (o.material === 'policarbonato' && o.corte === 'laser') throw new Error('Policarbonato não pode ser cortado no laser: queima, amarela a borda e solta fumaça tóxica. Use a router, ou troque para acrílico.');
  const diamCalc = m.diamCalcador || 0;
  if (!diamCalc) avisos.push('Diâmetro do calcador não informado: usei 6 mm para o rasgo da tampa. Meça e preencha na calibração da máquina.');
  const rasgoTampa = (diamCalc || 6) + 2 * o.folgaCalcador;
  if (o.corte === 'router' && o.rasgoAgulha < o.fresa) avisos.push(`O rasgo da agulha (${o.rasgoAgulha} mm) é mais estreito que a fresa (${o.fresa} mm): use fresa menor ou aumente o rasgo.`);

  const byId = Object.fromEntries(project.pieces.map((p) => [p.id, p]));
  const ax = pl.areaX, ay = pl.areaY;
  const mv = (pts) => pts.map(([x, y]) => [x + ax, y + ay]); // área -> placa
  const pecas = project.layout.filter((l) => byId[l.pieceId]).map((inst) => {
    const pc = byId[inst.pieceId];
    return {
      inst,
      janela: placedWindow(pc, inst).map(mv),
      costuras: seamPaths(pc).map((q) => ({ pts: mv(transformPts(q.pts, inst)), closed: q.closed })),
    };
  });
  if (!pecas.length) throw new Error('Não há peças na mesa.');

  const contorno = retArred(0, 0, pl.largura, pl.altura, pl.raioCanto);
  const furos = lerFuros(pl.furos).map((f) => circulo(f.x, f.y, f.d));
  const janelas = pecas.flatMap((p) => p.janela);
  const todasCostura = pecas.flatMap((p) => p.costuras);
  const rasgoT = uniao(faixa(todasCostura, rasgoTampa));
  const rasgoB = uniao(faixa(todasCostura, o.rasgoAgulha));

  // ilhas soltas na tampa (costura que fecha a volta) - só existe tampa nas montagens de 2 e 3 placas
  const partes = o.camadas === 1 ? 1 : diferenca([contorno], rasgoT);
  if (o.camadas === 1) {
    const dMin = Math.min(...pecas.map((p) => { const pc = byId[p.inst.pieceId]; return pc.seam?.modo === 'dxf' ? Infinity : (pc.seam?.distBorda ?? 1.5); }));
    const raio = (diamCalc || 6) / 2;
    if (dMin < raio) avisos.push(`Placa única: a costura fica a ${dMin} mm da borda e o calcador tem raio de ${raio} mm, então o calcador passa por cima da borda da janela. Use placa com espessura igual ou um pouco MENOR que a do couro, para o calcador não bater nem levantar a peça.`);
    if (pecas.some((p) => (byId[p.inst.pieceId].seam?.folgaJanela ?? 0.2) > 0.1)) avisos.push('Encaixe na pressão: a folga da janela está acima de 0,1 mm (aba Peças e costura). Para a peça ficar presa só pela pressão, comece com 0 mm e ajuste num corte de prova.');
  }
  if (partes > 1) avisos.push(`A tampa ficou dividida em ${partes} partes: há costura fechando a volta inteira, e o miolo da tampa fica solto. Deixe um trecho sem costura (ponte) em cada peça, ou prenda o miolo com fita/colado na camada de baixo.`);

  // conferências de material entre recortes
  const bbA = bbox(janelas.concat(rasgoT));
  if (bbA.x0 < 3 || bbA.y0 < 3 || bbA.x1 > pl.largura - 3 || bbA.y1 > pl.altura - 3) avisos.push('Algum recorte chega a menos de 3 mm da borda da placa. Confira a posição da área na placa.');

  // textos e marcas para gravar
  const gravar = [];
  const textos = [];
  const ox = ax + m.origemX, oy = ay + m.origemY;
  gravar.push({ pts: [[ox - 6, oy], [ox + 6, oy]] }, { pts: [[ox, oy - 6], [ox, oy + 6]] });
  pecas.forEach((p) => { const b = bbox(p.janela); textos.push({ x: b.x0, y: b.y1 + 2, h: 4, txt: p.inst.rotulo }); });
  textos.push({ x: 8, y: pl.altura - 10, h: 5, txt: `${project.nome || 'PROJETO'} - PROG ${project.numero || '101'} - FACE PARA CIMA` });
  textos.push({ x: ox + 4, y: oy + 2, h: 3, txt: 'ORIGEM' });

  // monta as placas lado a lado no mesmo arquivo
  const camadas = o.camadas === 1
    ? [['GABARITO', { corte: [contorno, ...furos, ...janelas], gravar: true }]]
    : o.camadas === 2
    ? [['TAMPA', { corte: [contorno, ...furos, ...rasgoT], gravar: true }], ['BASE_COM_REBAIXO', { corte: [contorno, ...furos, ...rasgoB], rebaixo: janelas }]]
    : [['TAMPA', { corte: [contorno, ...furos, ...rasgoT], gravar: true }], ['ENCAIXE', { corte: [contorno, ...furos, ...janelas] }], ['BASE', { corte: [contorno, ...furos, ...rasgoB] }]];
  const linhas = { CORTE: [], GRAVAR: [], REBAIXO: [], REFERENCIA: [] };
  const txts = [];
  camadas.forEach(([nome, c], i) => {
    const dx = i * (pl.largura + 15);
    const sh = (pts) => pts.map(([x, y]) => [x + dx, y]);
    c.corte.forEach((p) => linhas.CORTE.push({ pts: sh(p), closed: true }));
    (c.rebaixo || []).forEach((p) => linhas.REBAIXO.push({ pts: sh(p), closed: true }));
    if (c.gravar) {
      gravar.forEach((g) => linhas.GRAVAR.push({ pts: sh(g.pts), closed: false }));
      // rótulos de peça: na placa única ficam fora da janela (em cima dela não dá para gravar)
      textos.forEach((t) => txts.push({ layer: 'GRAVAR', ...t, x: t.x + dx }));
      todasCostura.forEach((q) => linhas.REFERENCIA.push({ pts: sh(q.pts), closed: q.closed }));
    }
    txts.push({ layer: 'REFERENCIA', x: dx, y: -8, h: 5, txt: `${nome} - ${o.material} - ${o.corte}` });
  });
  if (!linhas.REBAIXO.length) delete linhas.REBAIXO;
  const dxf = writeDXF({ linhas, textos: txts });
  const resumo = {
    placas: camadas.map(([n]) => n), largura: pl.largura, altura: pl.altura, rasgoTampa, rasgoAgulha: o.rasgoAgulha,
    janelas: janelas.length, furos: furos.length, partesTampa: partes,
  };
  return { dxf, avisos, resumo };
}
