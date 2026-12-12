// Testes da v15: biblioteca sem perda, restauração, DXF com bloco/espelho, textos sem acento.
import DxfParserCheck from 'dxf-parser';
import { parseDxf, medidaSuspeita } from '../src/core/dxfImport.js';
import { writeDXF, textoSimples } from '../src/core/dxfExport.js';
import { bbox } from '../src/core/geom.js';

// localStorage de mentira (o store usa o do navegador)
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

export async function testarV15(ok) {
  const st = await import('../src/store.js');
  // --- biblioteca: dois projetos com o mesmo nome não se apagam
  const a = { ...st.novoProjeto('Traseiro'), pieces: [{ id: 'x' }] };
  const b = { ...st.novoProjeto('Traseiro'), pieces: [{ id: 'y' }, { id: 'z' }] };
  st.salvarNaBiblioteca(a);
  ok(st.conferirNome(b).situacao === 'outro', 'biblioteca: percebe outro projeto com o mesmo nome');
  st.salvarNaBiblioteca(b, 'copia');
  let l = st.biblioteca();
  ok(l.length === 2 && l.some((x) => x.nome === 'Traseiro (2)'), `biblioteca: "salvar como cópia" mantém os dois (${l.map((x) => x.nome).join(' / ')})`);
  st.salvarNaBiblioteca({ ...a, nome: 'Traseiro renomeado' });
  l = st.biblioteca();
  ok(l.length === 2 && l.some((x) => x.nome === 'Traseiro renomeado'), 'biblioteca: renomear e salvar atualiza o mesmo projeto (não duplica)');
  // biblioteca antiga (sem id) continua abrindo e apagando
  mem.set('pesponto:biblioteca', JSON.stringify([{ nome: 'Antigo', criado: '2026-01-01', pieces: [] }, ...l]));
  const ant = st.biblioteca().find((x) => x.nome === 'Antigo');
  ok(ant && ant.id && st.biblioteca().find((x) => x.nome === 'Antigo').id === ant.id, 'biblioteca antiga (v14) ganha identificação fixa');
  st.removerDaBiblioteca(ant.id);
  ok(st.biblioteca().length === 2, 'apagar pelo id apaga só aquele projeto');

  // --- backup leva os números de programa; restaurar não apaga e não perde versão diferente
  st.registrarNumero('150', 'Traseiro');
  const bk = st.backupCompleto();
  ok(bk.numeros && bk.numeros['150'], 'backup completo leva os números de programa já usados');
  mem.clear();
  const proj0 = { ...st.novoProjeto('Aberto agora'), pieces: [{ id: 'q' }] };
  st.salvarAtual(proj0);
  const alterado = JSON.parse(JSON.stringify(bk));
  alterado.biblioteca[0].pieces.push({ id: 'nova' });
  const r1 = st.restaurarBackup({ ...bk, atual: { ...st.novoProjeto('Do backup'), pieces: [] } });
  const r2 = st.restaurarBackup(alterado);
  ok(st.numerosUsados()['150'], 'restaurar devolve os números de programa usados');
  ok(r2.copias === 1 && r2.iguais === 1, `restaurar de novo: igual é ignorado, versão diferente entra como cópia (${JSON.stringify(r2)})`);
  ok(r1.guardado === 'Aberto agora' && st.biblioteca().some((x) => x.nome === 'Aberto agora'), 'restaurar guarda na biblioteca o projeto que estava aberto');
  // arquivo de um projeto só
  st.salvarAtual({ ...st.novoProjeto('Em uso'), pieces: [{ id: 'k' }] });
  const r3 = st.restaurarBackup({ nome: 'Projeto avulso', pieces: [], layout: [] });
  ok(r3.guardado === 'Em uso' && st.biblioteca().some((x) => x.nome === 'Em uso'), 'abrir arquivo de um projeto só guarda antes o que estava aberto');

  // --- DXF: peça dentro de BLOCO, com posição, escala e giro
  const quad = [[0, 0], [10, 0], [10, 5], [0, 5]];
  const lw = (pts, extra = '') => ['0', 'LWPOLYLINE', '8', '0', '90', String(pts.length), '70', '1', ...extra.split('|').filter(Boolean), ...pts.flatMap(([x, y]) => ['10', String(x), '20', String(y)])];
  const dxfBloco = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'BLOCKS', '0', 'BLOCK', '8', '0', '2', 'PECA', '70', '0', '10', '0', '20', '0', ...lw(quad), '0', 'ENDBLK', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'ENTITIES', '0', 'INSERT', '8', 'CORTE', '2', 'PECA', '10', '100', '20', '50', '41', '2', '42', '2', '50', '90', '0', 'ENDSEC', '0', 'EOF'].join('\n');
  const rb = parseDxf(dxfBloco);
  const bb = rb.contours[0] ? bbox([rb.contours[0]]) : null;
  ok(bb && Math.abs(bb.w - 10) < 0.01 && Math.abs(bb.h - 20) < 0.01 && Math.abs(bb.x0 - 90) < 0.01 && rb.deBloco === 1, `DXF com bloco: peça desmontada com escala 2 e giro 90° (${bb ? `${bb.w.toFixed(1)} × ${bb.h.toFixed(1)} em x=${bb.x0.toFixed(1)}` : 'nada'})`);

  // --- DXF: arco de desenho espelhado (eixo Z invertido)
  const arco = (z) => ['0', 'SECTION', '2', 'ENTITIES', '0', 'ARC', '8', '0', '10', '20', '20', '0', '40', '5', '50', '0', '51', '90', '230', String(z), '0', 'ENDSEC', '0', 'EOF'].join('\n');
  const pr = (txt) => { const d = new DxfParserCheck().parseSync(txt); return d.entities[0]; };
  ok(pr(arco(-1)).extrusionDirectionZ === -1, 'leitor de DXF entrega o eixo Z do arco');
  // arco espelhado + linhas fechando: centro em x = -20
  const fechado = (z) => { const t = arco(z).replace('0\nENDSEC\n0\nEOF', ''); const p0 = z < 0 ? [-25, 0] : [25, 0], p1 = z < 0 ? [-20, 5] : [20, 5], c = z < 0 ? [-20, 0] : [20, 0];
    const L = (a, b2) => ['0', 'LINE', '8', '0', '10', a[0], '20', a[1], '11', b2[0], '21', b2[1]].join('\n');
    return t + [L(p1, c), L(c, p0)].join('\n') + '\n0\nENDSEC\n0\nEOF'; };
  const re = parseDxf(fechado(-1));
  const be = re.contours[0] ? bbox([re.contours[0]]) : null;
  ok(be && Math.abs(be.x0 + 25) < 0.05 && Math.abs(be.x1 + 20) < 0.05, `arco espelhado fica do lado certo (x de ${be?.x0.toFixed(1)} a ${be?.x1.toFixed(1)}, esperado -25 a -20)`);

  // --- ponto menor nas curvas fechadas, igual nas retas
  {
    const { seamStitches } = await import('../src/core/stitches.js');
    const circ = Array.from({ length: 200 }, (_, i) => { const t = (i / 200) * 2 * Math.PI; return [5 * Math.cos(t), 5 * Math.sin(t)]; });
    const pc = { id: 'c', contour: circ, seam: { ponto: 3, arremate: { tipo: 'nenhum' } } };
    const st = seamStitches(pc)[0].stitches;
    const ds = st.slice(1).map((p, i) => Math.hypot(p[0] - st[i][0], p[1] - st[i][1]));
    const flecha = Math.max(...ds.map((d) => 3.5 - Math.sqrt(3.5 * 3.5 - (d / 2) ** 2)));
    ok(Math.max(...ds) < 2.5 && Math.min(...ds) >= 1.5 && flecha <= 0.21, `curva de raio 3,5 mm: ponto encurta para ${Math.max(...ds).toFixed(2)} mm, fio corta só ${flecha.toFixed(2)} mm da curva`);
    const st0 = seamStitches({ ...pc, seam: { ...pc.seam, curvaTol: 0 } })[0].stitches;
    const d0 = Math.max(...st0.slice(1).map((p, i) => Math.hypot(p[0] - st0[i][0], p[1] - st0[i][1])));
    ok(d0 > 2.6, `com a opção desligada, o ponto fica igual em toda a volta (${d0.toFixed(2)} mm)`);
  }

  // --- ficha do programa
  {
    const { fichaHTML } = await import('../src/core/ficha.js');
    const { buildProgram, DEFAULT_MACHINE } = await import('../src/core/program.js');
    const { retanguloExemplo } = await import('../src/core/samples.js');
    const r = retanguloExemplo(100, 40);
    const pj = { nome: 'Teste <ficha>', numero: '123', machine: DEFAULT_MACHINE, pieces: [r], layout: [{ id: 'a', pieceId: r.id, x: 100, y: 60, rot: 0, rotulo: '1E' }, { id: 'b', pieceId: r.id, x: 240, y: 60, rot: 0, rotulo: '1D' }] };
    const pr = buildProgram(pj);
    const h = fichaHTML(pj, pr, { camadas: 1 }, 'v15');
    ok(h.includes('<div class="num">123</div>') && (h.match(/<circle/g) || []).length === pr.order.length && h.includes('Teste &lt;ficha&gt;'), `ficha do programa: número, ${pr.order.length} costuras numeradas na ordem, nome protegido`);
  }

  // --- medida suspeita e textos sem acento
  ok(medidaSuspeita(4, 2) && medidaSuspeita(4, 2).sugestoes[0].fator === 25.4, 'peça de 4 mm: sugere que estava em polegada');
  ok(medidaSuspeita(120, 60) === null, 'peça de 120 × 60 mm: medida normal, sem aviso');
  ok(textoSimples('Gáspea ção – nº') === 'Gaspea cao - no', `texto do DXF sem acento: "${textoSimples('Gáspea ção – nº')}"`);
  const d = writeDXF({ linhas: { CORTE: [] }, textos: [{ layer: 'GRAVAR', x: 0, y: 0, h: 3, txt: 'Traseiro Ação' }] });
  ok(/^[\x00-\x7f]*$/.test(d) && d.includes('Traseiro Acao'), 'DXF do gabarito só com caracteres simples');
}
