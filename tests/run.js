// Testes automáticos do núcleo. Rode: npm test
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { traseiroExemplo, retanguloExemplo, testPrograms } from '../src/core/samples.js';
import { buildProgram, DEFAULT_MACHINE, checkLayout } from '../src/core/program.js';
import { writeDST } from '../src/core/dst.js';
import { writeDXF } from '../src/core/dxfExport.js';
import { parseDxf } from '../src/core/dxfImport.js';
import { autoNest } from '../src/core/nest.js';
import { seamStitches } from '../src/core/stitches.js';
import { length, girarPts, anguloEndireitar } from '../src/core/geom.js';
import { testarScanner } from './scan_test.js';
import { gerarGabarito } from '../src/core/gabarito.js';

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
} catch (e) { ok(false, 'verificação python: ' + e.message); }

// 4. DXF: exporta e relê
const dxf = writeDXF({ linhas: { JANELA: [{ pts: ret.contour, closed: true }], COSTURA: [{ pts: s1.pts, closed: true }] } });
const back = parseDxf(dxf);
ok(back.contours.length === 1 && back.seams.length === 1, `DXF relido: ${back.contours.length} contorno, ${back.seams.length} costura`);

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

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES PASSARAM');
process.exit(falhas ? 1 : 0);
