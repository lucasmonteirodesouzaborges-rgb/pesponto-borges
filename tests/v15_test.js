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

// ---- v16: ajustes para o painel
export async function testarV16(ok) {
  const { trechosLentos, ajustesPainel, alcanceDaOrigem } = await import('../src/core/painel.js');
  const { buildProgram, DEFAULT_MACHINE } = await import('../src/core/program.js');
  const { retanguloExemplo, traseiroExemplo } = await import('../src/core/samples.js');
  // calibração do scanner vai no backup; restaurar não troca a que já existe
  {
    const st = await import('../src/store.js');
    st.apagarPerfilScanner();
    st.salvarPerfilScanner({ dpi: 300, x: 0.0844, y: 0.0849, data: '2026-12-12', erroX: 0.3, erroY: -0.3 });
    const bk = st.backupCompleto();
    ok(bk.scanner && bk.scanner.x === 0.0844, 'backup leva a calibração do scanner');
    st.restaurarBackup({ ...bk, scanner: { dpi: 300, x: 1, y: 1 } });
    ok(st.perfilScanner().x === 0.0844, 'restaurar não troca a calibração que já existe');
    st.apagarPerfilScanner();
    st.restaurarBackup(bk);
    ok(st.perfilScanner()?.y === 0.0849, 'restaurar traz a calibração quando não há nenhuma');
    st.apagarPerfilScanner();
  }
  // reta comprida: nada lento; quadrado: 4 cantos
  const reta = Array.from({ length: 30 }, (_, i) => [i * 3, 0]);
  ok(trechosLentos(reta).length === 0, 'reta: nenhum trecho lento');
  const q = []; for (const [a, b] of [[[0, 0], [30, 0]], [[30, 0], [30, 30]], [[30, 30], [0, 30]], [[0, 30], [0, 0]]]) for (let i = 0; i < 10; i++) q.push([a[0] + ((b[0] - a[0]) * i) / 10, a[1] + ((b[1] - a[1]) * i) / 10]);
  q.push([0, 0]);
  const tq = trechosLentos(q);
  ok(tq.length === 3 && tq.every((t) => t.motivo === 'canto'), `quadrado: 3 cantos internos marcados (${tq.map((t) => `${t.de}-${t.ate}`).join(', ')})`);
  // arremate vai-e-volta não vira canto
  const vv = [[0, 0], [1.5, 0], [3, 0], [1.5, 0], [0, 0], [3, 0], [6, 0], [9, 0], [12, 0]];
  ok(trechosLentos(vv).length === 0, 'vai e volta do arremate não conta como canto');
  // programa real
  const r = retanguloExemplo(100, 40), t = traseiroExemplo();
  const pj = { machine: DEFAULT_MACHINE, pieces: [r, t], layout: [{ id: 'a', pieceId: r.id, x: 100, y: 60, rot: 0, rotulo: 'R' }, { id: 'b', pieceId: t.id, x: 250, y: 100, rot: 0, rotulo: 'T' }] };
  const pr = buildProgram(pj);
  const aj = ajustesPainel(pr, DEFAULT_MACHINE);
  const ret = aj.find((a) => a.rotulo === 'R');
  ok(ret && ret.lentos.length >= 3 && ret.lentos.every((x) => x.de >= 1 && x.ate <= ret.pontos), `retângulo: ${ret?.lentos.length} trechos lentos nos cantos, numerados dentro da costura`);
  ok(ajustesPainel(pr, { ...DEFAULT_MACHINE, lentoAuto: false }).every((a) => !a.lentos.length), 'opção desligada: nenhuma sugestão');
  const al = alcanceDaOrigem(pr.cmds);
  const xs = pr.cmds.filter((c) => c.x !== undefined).map((c) => c.x), ys = pr.cmds.filter((c) => c.y !== undefined).map((c) => c.y);
  ok(al.esquerda === Math.ceil(-Math.min(0, ...xs) - 1e-9) && al.fundo === Math.ceil(Math.max(0, ...ys) - 1e-9) && al.direita > 0, `alcance a partir da origem: esq ${al.esquerda}, dir ${al.direita}, frente ${al.frente}, fundo ${al.fundo} mm`);
}

// ---- v17: editor de pontos (velocidade por trecho, não costurar, mover) ----
export async function testarV17(ok) {
  const { buildProgram, DEFAULT_MACHINE } = await import('../src/core/program.js');
  const { ajustesPainel } = await import('../src/core/painel.js');
  const { aplicarNaCostura } = await import('../src/core/edicao.js');
  const { writeDST } = await import('../src/core/dst.js');
  const { retanguloExemplo } = await import('../src/core/samples.js');
  const r = retanguloExemplo(100, 40);
  const base = { machine: DEFAULT_MACHINE, pieces: [r], layout: [{ id: 'a', pieceId: r.id, x: 175, y: 80, rot: 0, rotulo: '1E' }] };
  const p0 = buildProgram(base);
  const q0 = p0.order[0], n = q0.stitches.length;
  ok(p0.order.length === 1 && q0.idx === 0 && q0.nOrig === n, `programa sem edição: 1 costura de ${n} pontos`);
  // velocidade
  const ev = { id: 'e1', inst: 'a', costura: 0, n, de: 10, ate: 20, tipo: 'vel', vel: 800 };
  const p1 = buildProgram({ ...base, edicoes: [ev] });
  const man = ajustesPainel(p1, DEFAULT_MACHINE)[0].lentos.filter((t) => t.manual);
  ok(man.length === 1 && man[0].de === 11 && man[0].ate === 21 && man[0].vel === 800, `velocidade 800 nos pontos 11 a 21 vai para a lista do painel (${JSON.stringify(man)})`);
  ok(p1.cmds.filter((c) => c.vel === 800).length === 11 && p1.cmds.length === p0.cmds.length, 'velocidade não muda os pontos do DST');
  ok(Buffer.compare(Buffer.from(writeDST(p1.cmds).bytes), Buffer.from(writeDST(p0.cmds).bytes)) === 0, 'DST com velocidade definida é idêntico (o DST não leva velocidade)');
  // não costurar
  const ep = { id: 'e2', inst: 'a', costura: 0, n, de: 30, ate: 40, tipo: 'pular', arremate: true };
  const p2 = buildProgram({ ...base, edicoes: [ep] });
  ok(p2.order.length === 2 && p2.stats.cortes === 2, `não costurar: a costura vira 2 partes com 2 cortes (${p2.order.length} partes)`);
  const fim1 = p2.order[0].stitches, ini2 = p2.order[1].stitches;
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  ok(d(fim1[fim1.length - 1], q0.stitches[30]) < 1e-9 && d(ini2[0], q0.stitches[40]) < 1e-9, 'para no ponto 31 e recomeça no 41');
  ok(fim1.length === 31 + 4 && ini2.length === (n - 40) + 4, `arremate de vai e volta nas pontas novas (${fim1.length} e ${ini2.length} pontos)`);
  const p2b = buildProgram({ ...base, edicoes: [{ ...ep, arremate: false }] });
  ok(p2b.order[0].stitches.length === 31, 'sem arremate quando desmarcado');
  ok(p2.order[1].orig[0] === 40, 'parte nova guarda o número do ponto original (para o editor)');
  // mover: pequeno passa; para fora da peça bloqueia
  const em = { id: 'e3', inst: 'a', costura: 0, n, de: 15, ate: 15, tipo: 'mover', dx: 0.3, dy: 0 };
  const p3 = buildProgram({ ...base, edicoes: [em] });
  ok(Math.abs(p3.order[0].stitches[15][0] - q0.stitches[15][0] - 0.3) < 1e-9 && !Object.keys(p3.probs).length, 'mover um ponto 0,3 mm: aplicado, sem problema');
  const p4 = buildProgram({ ...base, edicoes: [{ ...em, dx: 0, dy: -20 }] });
  ok(p4.probs.a && /movido/.test(p4.probs.a), `mover para fora da peça bloqueia o DST e diz que foi no editor (${p4.probs.a?.slice(0, 60)}…)`);
  // edição desatualizada: costura mudou
  const p5 = buildProgram({ ...base, edicoes: [{ ...ev, n: n + 3 }] });
  ok(p5.avisos.some((a) => /desatualizadas/.test(a)) && !p5.cmds.some((c) => c.vel), 'edição de costura que mudou: avisa e não aplica');
  // velocidade manual tira a sugestão automática do mesmo trecho
  const auto = ajustesPainel(p0, DEFAULT_MACHINE)[0].lentos[0];
  const p6 = buildProgram({ ...base, edicoes: [{ ...ev, de: auto.de - 1, ate: auto.ate - 1, vel: 600 }] });
  const l6 = ajustesPainel(p6, DEFAULT_MACHINE)[0].lentos;
  ok(l6.filter((t) => t.de <= auto.ate && t.ate >= auto.de).length === 1 && l6.find((t) => t.manual).vel === 600, 'velocidade definida vale mais que a sugestão no mesmo trecho');
  // função isolada: tirar um ponto só
  const so = aplicarNaCostura({ stitches: q0.stitches, inst: { id: 'a' }, idx: 0 }, [{ inst: 'a', costura: 0, n, de: 5, ate: 5, tipo: 'pular' }]);
  ok(so.partes.length === 1 && so.partes[0].stitches.length === n - 1, 'tirar um ponto: costura segue sem ele');
}

// ---- v18: rasgo do gabarito de 2/3 placas acompanha os pontos movidos no editor ----
export async function testarV18(ok) {
  const { buildProgram, DEFAULT_MACHINE, placaDaMaquina } = await import('../src/core/program.js');
  const { gerarGabarito } = await import('../src/core/gabarito.js');
  const { retanguloExemplo } = await import('../src/core/samples.js');
  const r = retanguloExemplo(100, 40);
  const base = { machine: DEFAULT_MACHINE, pieces: [r], layout: [{ id: 'a', pieceId: r.id, x: 175, y: 80, rot: 0, rotulo: '1E' }], gabarito: { camadas: 2 } };
  const p0 = buildProgram(base);
  const q0 = p0.order[0], n = q0.stitches.length;
  // ponto no meio de um lado comprido, movido 2,5 mm para dentro da peça (fora do rasgo de 3 mm original)
  const xs = q0.stitches.map((p) => p[0]), ys = q0.stitches.map((p) => p[1]);
  const meio = [(Math.min(...xs) + Math.max(...xs)) / 2, Math.min(...ys)];
  let i = 0; q0.stitches.forEach((p, k) => { if (Math.hypot(p[0] - meio[0], p[1] - meio[1]) < Math.hypot(q0.stitches[i][0] - meio[0], q0.stitches[i][1] - meio[1])) i = k; });
  const dy = 2.5; // lado da frente: +Y vai para dentro da peça
  const proj = { ...base, edicoes: [{ id: 'e', inst: 'a', costura: 0, n, de: i, ate: i, tipo: 'mover', dx: 0, dy }] };
  const p1 = buildProgram(proj);
  ok(!Object.keys(p1.probs).length, 'ponto movido 2,5 mm para dentro da peça: agulha continua dentro da peça');
  ok(p1.avisos.some((a) => /rasgo do gabarito/.test(a)), 'aviso: rasgo redesenhado, cortar o gabarito de novo se já estava cortado');
  ok(!buildProgram({ ...proj, gabarito: { camadas: 1 } }).avisos.some((a) => /rasgo do gabarito/.test(a)), 'placa única: sem esse aviso (a janela já é conferida)');
  // o ponto movido tem que estar dentro de um recorte da BASE (2ª placa) no DXF novo, e fora no antigo
  const pl = placaDaMaquina(DEFAULT_MACHINE);
  const pm = p1.order[0].stitches[i];
  const alvo = [pm[0] - pl.x0 + pl.largura + 15, pm[1] - pl.y0];
  const dentroDe = (dxf) => {
    const ent = new DxfParserCheck().parseSync(dxf).entities.filter((e) => e.layer === 'CORTE_DENTRO' && e.vertices);
    // par-ímpar somando todos os contornos (o rasgo de uma costura fechada é um anel: contorno de fora + furo)
    return ent.filter((e) => { const v = e.vertices; let c = false; for (let a = 0, b = v.length - 1; a < v.length; b = a++) { if ((v[a].y > alvo[1]) !== (v[b].y > alvo[1]) && alvo[0] < ((v[b].x - v[a].x) * (alvo[1] - v[a].y)) / (v[b].y - v[a].y) + v[a].x) c = !c; } return c; }).length % 2 === 1;
  };
  const novo = gerarGabarito(proj, { camadas: 2 }), velho = gerarGabarito(base, { camadas: 2 });
  ok(dentroDe(novo.dxf) && !dentroDe(velho.dxf), `rasgo da agulha acompanha o ponto movido (novo: ${dentroDe(novo.dxf)}, antes da edição: ${dentroDe(velho.dxf)})`);
  // trecho "não costurar" grande: o rasgo deixa de passar ali
  const pular = { ...base, edicoes: [{ id: 'p', inst: 'a', costura: 0, n, de: 10, ate: 60, tipo: 'pular', arremate: true }] };
  const mid = q0.stitches[35];
  const alvo2 = [mid[0] - pl.x0 + pl.largura + 15, mid[1] - pl.y0];
  alvo.splice(0, 2, ...alvo2);
  ok(!dentroDe(gerarGabarito(pular, { camadas: 2 }).dxf) && dentroDe(velho.dxf), 'trecho sem costura: o rasgo não é cortado ali (a placa fica mais firme)');
}
