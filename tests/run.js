import { execSync } from 'node:child_process';
// Testes automáticos do núcleo. Rode: npm test
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { traseiroExemplo, retanguloExemplo, testPrograms } from '../src/core/samples.js';
import { buildProgram, DEFAULT_MACHINE, checkLayout } from '../src/core/program.js';
import { writeDST } from '../src/core/dst.js';
import { writeDXF } from '../src/core/dxfExport.js';
import { parseDxf } from '../src/core/dxfImport.js';
import { autoNest } from '../src/core/nest.js';
import { seamStitches, pontosPerigosos, editarTrechos, remapearTrechos, anelCostura, pontoNoAnel, fracaoNoAnel, arcoCurto } from '../src/core/stitches.js';
import { length, girarPts, anguloEndireitar, area, bbox } from '../src/core/geom.js';
import { testarScanner } from './scan_test.js';
import { gerarGabarito, testePosicaoPlaca, gerarProva } from '../src/core/gabarito.js';
import { criarZip } from '../src/core/zip.js';
import { limparPiques, selecionarTrecho, retaNoTrecho, suavizarTrecho, moverPontos, garantirVertice, indicesTrecho } from '../src/core/editContorno.js';
import { remapearPorContorno } from '../src/core/stitches.js';
import { placaDaMaquina, areaUtil } from '../src/core/program.js';
import { testarV15, testarV16, testarV17, testarV18 } from './v15_test.js';

let falhas = 0;
const ok = (c, msg) => { console.log((c ? 'OK   ' : 'FALHA') + ' ' + msg); if (!c) falhas++; };
fs.mkdirSync('tests/out', { recursive: true });

// 1. Retângulo 100x40: costura a 1,5 mm da borda => perímetro 2*(97+37)=268 mm
const ret = retanguloExemplo(100, 40);
ret.seam = { arremate: { tipo: 'nenhum' } };
const s1 = seamStitches(ret)[0];
const per = length(s1.pts, true);
ok(Math.abs(per - 268) < 0.5, `perímetro da costura do retângulo = ${per.toFixed(2)} mm (esperado 268)`);
const maxp = Math.max(...s1.stitches.slice(1).map((p, i) => Math.hypot(p[0] - s1.stitches[i][0], p[1] - s1.stitches[i][1])));
ok(maxp <= 3.05, `maior ponto do retângulo = ${maxp.toFixed(2)} mm (pedido 3,0)`);
ok(s1.stitches.some(([x, y]) => Math.abs(x - 48.5) < 0.01 && Math.abs(y - 18.5) < 0.01), 'tem ponto exatamente no canto (48,5 ; 18,5)');

// 1b. Início da volta a 0,3 mm de um canto não pode gerar ponto minúsculo
for (const ini of [0.0011, 0.2510, 0.4989, 0.7473]) {
  const r2 = retanguloExemplo(100, 40); r2.seam = { inicio: ini, arremate: { tipo: 'nenhum' } };
  const st = seamStitches(r2)[0].stitches;
  const mn = Math.min(...st.slice(1).map((p, i) => Math.hypot(p[0] - st[i][0], p[1] - st[i][1])));
  ok(mn >= 1.0, `início em ${(ini * 100).toFixed(2)}%: menor ponto ${mn.toFixed(2)} mm`);
}
// borboleta: contorno cheio de detalhes pequenos
{
  const pts = []; for (let i = 0; i < 400; i++) { const t = (i / 400) * 2 * Math.PI; const r = 30 + 18 * Math.cos(4 * t) + 2 * Math.sin(37 * t); pts.push([r * Math.cos(t), r * Math.sin(t)]); }
  const b = { id: 'b', contour: pts, seam: {} };
  const ss = seamStitches(b);
  const mn = Math.min(...ss.flatMap((q) => q.stitches.slice(1).map((p, i) => Math.hypot(p[0] - q.stitches[i][0], p[1] - q.stitches[i][1])).filter((d) => d > 0.05)));
  ok(mn >= 1.0, `forma com detalhes pequenos: menor ponto ${mn.toFixed(2)} mm`);
}

// 2. Encaixe automático: 2 pares de traseiro na 350x200
const tr = traseiroExemplo();
const items = [1, 2].flatMap((n) => [{ piece: tr, mirror: false, rotulo: `${n}E` }, { piece: tr, mirror: true, rotulo: `${n}D` }]);
const t0 = Date.now();
const nest = autoNest(items, DEFAULT_MACHINE);
ok(nest.sobra.length === 0, `encaixe: ${nest.posicoes.length} peças posicionadas em ${Date.now() - t0} ms, sobraram ${nest.sobra.length}`);
const project = { machine: DEFAULT_MACHINE, pieces: [tr], layout: nest.posicoes.map((p, i) => ({ id: 'i' + i, ...p })) };
const probs = checkLayout(project);
ok(Object.keys(probs).length === 0, 'encaixe sem peças fora da área ou encostadas ' + JSON.stringify(probs));

// 3. Programa + DST
const prog = buildProgram(project);
ok(prog.stats.costuras === 8, `costuras no programa = ${prog.stats.costuras} (4 peças x 2 trechos)`);
ok(prog.avisos.length === 0, 'sem avisos: ' + prog.avisos.join(' | '));
const dst = writeDST(prog.cmds, { nome: 'TESTE' });
fs.writeFileSync('tests/out/programa.dst', dst.bytes);
const expected = prog.cmds.filter((c) => c.t === 'stitch').map((c) => [Math.round(c.x * 10), Math.round(c.y * 10)]);
fs.writeFileSync('tests/out/esperado.json', JSON.stringify(expected));
for (const t of testPrograms()) fs.writeFileSync(`tests/out/${t.nome}.DST`, writeDST(t.cmds, { nome: t.nome, corte: t.corte }).bytes);

// confere com o pyembroidery (leitor independente)
try {
  const r = execFileSync('python3', ['-I', 'tests/check_dst.py', 'tests/out/programa.dst', 'tests/out/esperado.json']).toString().trim();
  ok(r.startsWith('IGUAL'), 'DST relido pelo pyembroidery: ' + r);
  const r2 = execFileSync('python3', ['-I', 'tests/check_tests.py', 'tests/out']).toString().trim();
  ok(!r2.includes('ERRO'), 'arquivos de teste da máquina:\n' + r2);
} catch (e) { ok(false, 'verificação python: ' + (String(e.stderr || e.message).includes('pyembroidery') ? 'falta a biblioteca pyembroidery. Instale com: pip install pyembroidery' : e.message)); }

// 4. DXF: exporta e relê
const dxf = writeDXF({ linhas: { JANELA: [{ pts: ret.contour, closed: true }], COSTURA: [{ pts: s1.pts, closed: true }] } });
const back = parseDxf(dxf);
ok(back.contours.length === 1 && back.seams.length === 1, `DXF relido: ${back.contours.length} contorno, ${back.seams.length} costura`);


// ---- Apagar / somar trechos ----
{
  const r = retanguloExemplo(100, 40);
  const quase = (a, b) => Math.abs(a - b) < 1e-6;
  let t = editarTrechos([{ de: 0, ate: 1 }], { de: 0.1, ate: 0.2 }, 'apagar');
  ok(t.length === 1 && quase(t[0].de, 0.2) && quase(t[0].ate, 0.1), `apagar no meio da volta inteira vira 1 trecho que passa pelo início (sem corte de linha à toa): ${JSON.stringify(t)}`);
  t = editarTrechos(t, { de: 0.5, ate: 0.6 }, 'apagar');
  ok(t.length === 2, `apagar 2º pedaço: 2 trechos (${JSON.stringify(t)})`);
  t = editarTrechos(t, { de: 0.05, ate: 0.65 }, 'somar');
  ok(t.length === 1 && quase(t[0].de, 0) && quase(t[0].ate, 1), 'somar por cima dos buracos volta à volta inteira');
  t = editarTrechos([{ de: 0.2, ate: 0.4 }], { de: 0.9, ate: 0.1 }, 'apagar');
  ok(t.length === 1 && quase(t[0].de, 0.2), 'apagar trecho que passa pelo início não mexe no resto');
  t = editarTrechos([{ de: 0.2, ate: 0.4 }], { de: 0, ate: 1 }, 'apagar');
  ok(t.length === 0, 'apagar tudo = sem costura');
  const pc = { ...r, seam: { ...r.seam, trechos: editarTrechos([{ de: 0, ate: 1 }], arcoCurto(0.3, 0.45), 'apagar') } };
  const sc = seamStitches(pc);
  ok(sc.length === 1 && !sc[0].closed, `costura com 1 buraco = 1 costura aberta (${sc.length})`);
  const L = length(sc[0].pts, false);
  ok(Math.abs(L - 0.85 * 268) < 1.5, `comprimento costurado 85% da volta: ${L.toFixed(1)} mm`);
  // trechos ficam no mesmo lugar ao mudar partida/sentido/distância
  const pc2 = { ...r, seam: { ...r.seam, trechos: [{ de: 0.1, ate: 0.3 }] } };
  const a0 = anelCostura(pc2), pA = pontoNoAnel(a0, 0.1), pB = pontoNoAnel(a0, 0.3);
  for (const ch of [{ inicio: 0.37 }, { sentido: 'antihorario' }, { distBorda: 2.5 }]) {
    const tr2 = remapearTrechos(pc2, ch);
    const pn = { ...pc2, seam: { ...pc2.seam, ...ch, trechos: tr2 } };
    const an = anelCostura(pn);
    const ini = pontoNoAnel(an, tr2[0].de), fim = pontoNoAnel(an, tr2[0].ate);
    const [eA, eB] = ch.sentido ? [pB, pA] : [pA, pB];
    const d = Math.max(Math.hypot(ini[0] - eA[0], ini[1] - eA[1]), Math.hypot(fim[0] - eB[0], fim[1] - eB[1]));
    ok(d < 1.5, `trecho fica no lugar ao mudar ${Object.keys(ch)[0]} (desvio ${d.toFixed(2)} mm)`);
    const len = length(seamStitches(pn)[0].pts, false);
    ok(Math.abs(len - length(seamStitches(pc2)[0].pts, false)) < 4, `  e com o mesmo tamanho (${len.toFixed(1)} mm)`);
  }
  // peça sem costura gera aviso
  const projSem = { pieces: [{ ...r, seam: { ...r.seam, trechos: [] } }], layout: [{ pieceId: r.id, x: 175, y: 100, rot: 0, mirror: false, rotulo: 'A' }] };
  const prS = buildProgram(projSem, { ...DEFAULT_MACHINE });
  ok(prS.avisos.some((a) => a.includes('sem nenhum trecho')), 'aviso de peça sem costura');
}

// ---- Regra da agulha: arremate nunca sai da peça ----
{
  // peça em "T" com tira estreita (igual à gáspea do arquivo 102): costura fechada começando no topo da tira
  const T = [[-40,0],[40,0],[40,10],[4,14],[4,50],[-4,50],[-4,14],[-40,10]];
  for (const inicio of [0, 0.02, 0.3, 0.47, 0.5, 0.52, 0.75, 0.98]) for (const tipo of ['vaivem','condensado','sobreposicao']) {
    const pc = { id: 'T', contour: T, seam: { distBorda: 1.5, ponto: 3, inicio, arremate: { tipo, pontos: 3, passo: 3 } } };
    const pp = pontosPerigosos(pc, 0.8);
    if (pp.length) ok(false, `T inicio ${inicio} ${tipo}: ${pp.length} ponto(s) perigoso(s), pior ${Math.min(...pp.map((q) => q.d)).toFixed(2)} mm`);
  }
  ok(true, 'tira estreita: nenhum ponto de arremate sai da peça (8 partidas x 3 tipos de arremate)');
  ok(pontosPerigosos(traseiroExemplo(), 0.8).length === 0 && pontosPerigosos(retanguloExemplo(100, 40), 0.8).length === 0, 'exemplos sem pontos perigosos');
  const r = retanguloExemplo(100, 40);
  const pr = buildProgram({ pieces: [{ ...r, seam: { ...r.seam, distBorda: 0.5 } }], layout: [{ id: 'i1', pieceId: r.id, x: 175, y: 100, rot: 0, mirror: false, rotulo: 'A' }] });
  ok(Object.keys(pr.probs).length === 1 && pr.probs.i1.includes('folga mínima da agulha'), 'costura a 0,5 mm da borda bloqueia o DST: ' + (pr.probs.i1 || ''));
}

// ---- Placa do gabarito = encaixe no rebaixo da máquina ----
{
  const placa = { cadastrada: true, largura: 180, altura: 120, raioCanto: 8, espessura: 2, agulhaX: 90, agulhaY: 60, folga: 0.1, bordaMin: 6, furos: '' };
  const M = { ...DEFAULT_MACHINE, origemX: 175, origemY: 100, placa };
  const P = placaDaMaquina(M);
  ok(P.x0 === 85 && P.y0 === 40 && P.x1 === 265 && P.y1 === 160, `placa na mesa: ${P.x0},${P.y0} a ${P.x1},${P.y1}`);
  ok(placaDaMaquina({ ...M, placa: { largura: 390, altura: 240, areaX: 20, areaY: 20 } }).largura === 200, 'modelo antigo de placa é descartado');
  const A = areaUtil(M);
  ok(Math.abs(A.x0 - 91.1) < 1e-9 && Math.abs(A.y1 - 153.9) < 1e-9, 'área útil = placa menos borda mínima e folga');
  const r = retanguloExemplo(100, 40);
  const n = autoNest([{ piece: r, mirror: false, rotulo: 'A' }, { piece: r, mirror: true, rotulo: 'B' }], M);
  const proj = { machine: M, nome: 'TESTE', numero: '105', pieces: [r], layout: n.posicoes.map((p, i) => ({ id: 'n' + i, ...p })) };
  ok(n.posicoes.length === 2 && !Object.keys(checkLayout(proj)).length, `organizar coloca 2 retângulos 100x40 dentro da placa 180x120 (${n.posicoes.length})`);
  const n4 = autoNest([1, 2, 3, 4].map((k) => ({ piece: r, mirror: false, rotulo: 'R' + k })), M);
  const p4 = { ...proj, layout: n4.posicoes.map((p, i) => ({ id: 'q' + i, ...p })) };
  ok(n4.posicoes.length === 3 && n4.sobra.length === 1 && !Object.keys(checkLayout(p4)).length, `4 retângulos: ${n4.posicoes.length} cabem (um de pé), 1 sobra, sem conflito`);
  const g = gerarGabarito(proj, { camadas: 1 });
  const lido = parseDxf(g.dxf);
  const placaDxf = lido.contours.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a));
  const bb = bbox([placaDxf]);
  ok(Math.abs(bb.w - 179.8) < 0.01 && Math.abs(bb.h - 119.8) < 0.01, `contorno da placa = rebaixo - 2x folga: ${bb.w.toFixed(2)} x ${bb.h.toFixed(2)}`);
  ok(!g.avisos.some((a) => a.includes('borda da placa')) && !g.avisos.some((a) => a.includes('provisório')), 'janelas dentro da placa, sem aviso de provisório');
  // janela em relação à placa bate com a costura em relação à agulha
  const jan = lido.contours.filter((c) => c !== placaDxf).map((c) => bbox([c]));
  const inst = proj.layout[0], wx = inst.x - P.x0;
  ok(jan.some((b) => Math.abs((b.x0 + b.x1) / 2 - wx) < 0.2), 'janela cai na posição certa da placa');
  const fora = gerarGabarito({ ...proj, layout: [{ ...proj.layout[0], x: 60 }] }, { camadas: 1 });
  ok(fora.avisos.some((a) => a.includes('borda da placa')), 'peça fora da placa: avisa');
  const t = testePosicaoPlaca(M);
  ok(t.alvos.length === 5 && t.cmds.filter((c) => c.t === 'stitch').length === 10 && t.cmds.filter((c) => c.t === 'stitch').every((c, i, a) => i % 2 === 0 || Math.hypot(c.x - a[i - 1].x, c.y - a[i - 1].y) > 0.25), 'teste de posição: 5 alvos, 2 descidas de agulha de verdade em cada (sem ponto de tamanho zero)');
  const dst = writeDST(t.cmds, { nome: 'TPLACA', corte: 'tajima' });
  fs.writeFileSync('/tmp/TPLACA.DST', Buffer.from(dst.bytes));
  ok(parseDxf(t.dxf).contours.length >= 6, 'TPLACA.dxf: placa + 5 furos');
}

// ---- Ajustar contorno: piques, reta, curva, mover ----
{
  const dens = (p, st = 0.3) => { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / st)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; };
  const ruido = (p, a) => p.map(([x, y], i) => [x + a * Math.sin(i * 1.7), y + a * Math.cos(i * 2.3)]);
  const P = [[0,0],[100,0],[100,15],[101,15.5],[101,16.5],[100,17],[100,40],[50.75,40],[50,39],[49.25,40],[0,40]];
  for (const [nome, poly] of [['limpo', P], ['scanner (denso + ruído)', ruido(dens(P), 0.05)]]) {
    const r = limparPiques(poly);
    const qn = Math.max(...[[0,0],[100,0],[100,40],[0,40]].map((c) => Math.min(...r.poly.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])))));
    ok(r.n === 2 && Math.abs(area(r.poly) - 4000) < 6 && qn < 0.1, `piques (${nome}): ${r.n} removidos, área ${area(r.poly).toFixed(1)}, quinas a ${qn.toFixed(2)} mm`);
  }
  const T = [[-40,0],[40,0],[40,10],[4,14],[4,50],[-4,50],[-4,14],[-40,10]];
  ok(limparPiques(dens(T)).n === 0, 'junção da tira (quina de verdade) não é tratada como pique');
  const s1 = selecionarTrecho(P, [47, 40.3], [53, 39.8]);
  const rt = retaNoTrecho(s1.poly, s1.ia, s1.ib);
  ok(Math.abs(area(rt) - 4001.5) < 0.01 && rt[0][0] === 0 && rt[0][1] === 0, 'reta entre 2 pontos tapa o pique e o contorno começa no mesmo lugar');
  const cv = suavizarTrecho(s1.poly, s1.ia, s1.ib);
  ok(Math.min(...cv.filter((p) => Math.abs(p[0] - 50) < 1.5 && p[1] > 30).map((p) => p[1])) > 39.6, 'curva suave tira quase todo o pique');
  const g = garantirVertice(P, [100.2, 30]);
  ok(g.poly.length === P.length + 1 && moverPontos(g.poly, [g.idx], 0.5, 0)[g.idx][0] === 100.5, 'mover ponto: cria o ponto onde tocou e move 0,5 mm');
  const s3 = selecionarTrecho(P, [100, 14], [100, 18]);
  const mv = moverPontos(s3.poly, indicesTrecho(s3.poly.length, s3.ia, s3.ib), -1, 0);
  ok(Math.abs(bbox([mv]).x1 - 100) < 1e-9, 'mover trecho: a saliência anda 1 mm inteira');
  // trechos de costura ficam no lugar quando o contorno muda
  const r = retanguloExemplo(100, 40);
  const pc = { ...r, contour: dens(r.contour), seam: { ...r.seam, trechos: [{ de: 0.1, ate: 0.3 }] } };
  const novo = limparPiques(pc.contour).poly;
  const tr = remapearPorContorno(pc, { ...pc, contour: novo });
  const L1 = length(seamStitches(pc)[0].pts, false), L2 = length(seamStitches({ ...pc, contour: novo, seam: { ...pc.seam, trechos: tr } })[0].pts, false);
  ok(Math.abs(L1 - L2) < 1, `trecho de costura continua do mesmo tamanho depois de editar o contorno (${L1.toFixed(1)} / ${L2.toFixed(1)} mm)`);
}

// ---- Encaixe: compensação do laser, meia-lua, prova de 3 janelas, pacote ZIP ----
{
  const placa = { cadastrada: true, largura: 180, altura: 120, raioCanto: 8, espessura: 2, agulhaX: 90, agulhaY: 60, folga: 0.1, bordaMin: 6, furos: '' };
  const M = { ...DEFAULT_MACHINE, origemX: 175, origemY: 100, placa };
  const r = retanguloExemplo(80, 40);
  const r2 = { ...r, seam: { ...r.seam, trechos: [{ de: 0.55, ate: 0.95 }] } }; // costura só atrás: a meia-lua vai para a frente
  const proj = { machine: M, nome: 'T', numero: '120', pieces: [r2], layout: [{ id: 'a', pieceId: r2.id, x: 175, y: 100, rot: 0, mirror: false, rotulo: 'A' }] };
  const janArea = (g) => { const c = parseDxf(g.dxf).contours; const pl = c.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a)); return c.filter((q) => q !== pl).map((q) => Math.abs(area(q))); };
  const semDedo = janArea(gerarGabarito(proj, { camadas: 1, corte: 'router', dedo: false }))[0];
  const comDedo = gerarGabarito(proj, { camadas: 1, corte: 'router', dedo: true });
  const aDedo = janArea(comDedo)[0];
  ok(Math.abs(semDedo - 3200) < 0.5 && aDedo - semDedo > 40 && aDedo - semDedo < 70, `meia-lua aumenta a janela só na meia-lua (${semDedo.toFixed(1)} -> ${aDedo.toFixed(1)} mm²)`);
  ok(!comDedo.avisos.some((a) => a.includes('meia-lua')), 'meia-lua longe da costura: sem aviso');
  const laser = janArea(gerarGabarito(proj, { camadas: 1, corte: 'laser', dedo: false, compLaser: 0.08 }))[0];
  const esperado = (80 - 0.16) * (40 - 0.16);
  ok(Math.abs(laser - esperado) < 0.3, `laser: janela desenhada 0,08 mm menor de cada lado (${laser.toFixed(2)} ≈ ${esperado.toFixed(2)} mm²)`);
  const pv = gerarProva(proj, r2.id, { corte: 'router', dedo: false }, 0.1);
  const cs = parseDxf(pv.dxf).contours.map((q) => bbox([q])).filter((b) => b.w < 90).map((b) => +b.w.toFixed(2)).sort((a, b) => a - b);
  ok(pv.folgas.join() === '-0.1,0,0.1' && cs.join() === '79.8,80,80.2', `prova: 3 janelas com folga -0,1 / 0 / +0,1 (larguras ${cs.join(' / ')} mm)`);
  const z = criarZip([{ nome: 'dh_pat/120.DST', dados: new Uint8Array([1, 2, 3]) }, { nome: '120_gabarito.dxf', dados: 'TESTE' }]);
  fs.writeFileSync('/tmp/teste_pacote.zip', Buffer.from(z));
  const out = execSync('python3 -c "import zipfile;z=zipfile.ZipFile(\'/tmp/teste_pacote.zip\');print(z.testzip(), sorted(z.namelist()))"').toString().trim();
  ok(out === "None ['120_gabarito.dxf', 'dh_pat/120.DST']", 'pacote ZIP válido com a pasta dh_pat: ' + out);
}

testarScanner(ok);

// 6. Endireitar peça escaneada torta
{
  const torto = girarPts(retanguloExemplo(100, 40).contour, 7.3);
  const a = anguloEndireitar(torto);
  ok(Math.abs(a + 7.3) < 0.1, `endireitar automático: retângulo torto 7,3° -> girar ${a}°`);
}

// 5. Gabarito
{
  const g1 = gerarGabarito(project, {});
  ok(g1.resumo.placas.join() === 'GABARITO' && g1.resumo.janelas === 4 && !g1.avisos.some((a) => a.includes('miolo')), `placa única (padrão): ${g1.resumo.placas.join()}, ${g1.resumo.janelas} janelas, sem aviso de miolo`);
  ok(g1.avisos.some((a) => a.includes('calcador passa por cima')), 'placa única: avisa da espessura por causa do calcador');
  const g = gerarGabarito(project, { camadas: 3, corte: 'router' });
  const lido = parseDxf(g.dxf);
  ok(g.resumo.placas.length === 3 && g.resumo.janelas === 4, `gabarito 3 placas: ${g.resumo.placas.join('/')}, ${g.resumo.janelas} janelas, tampa em ${g.resumo.partesTampa} parte(s), ${lido.contours.length} recortes no DXF`);
  ok(g.resumo.partesTampa === 1, 'traseiro com pontas sem costura: tampa inteira, sem miolo solto');
  ok(g.avisos.some((a) => a.includes('provisório')), 'avisa que a placa ainda é provisória');
  const pr = { machine: DEFAULT_MACHINE, pieces: [{ ...ret, seam: {} }], layout: [{ id: 'r', pieceId: ret.id, x: 175, y: 100, rot: 0, mirror: false, rotulo: '1E' }] };
  const g2 = gerarGabarito(pr, { camadas: 3 });
  ok(g2.resumo.partesTampa > 1 && g2.avisos.some((a) => a.includes('miolo')), `costura fechada: avisa miolo solto (tampa em ${g2.resumo.partesTampa} partes)`);
  let erro = ''; try { gerarGabarito(project, { material: 'policarbonato', corte: 'laser' }); } catch (e) { erro = e.message; }
  ok(erro.includes('Policarbonato'), 'bloqueia policarbonato no laser');
  fs.writeFileSync('tests/out/gabarito.dxf', g.dxf);
}

await testarV15(ok);
await testarV16(ok);
await testarV17(ok);
await testarV18(ok);

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES PASSARAM');
process.exit(falhas ? 1 : 0);
