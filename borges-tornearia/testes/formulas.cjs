// Confere as contas contra valores publicados ou calculados à mão. Rodar: npm test
const J = '../www/js/', F = require(J + 'formulas.js'), D = require(J + 'dados.js'), C = require(J + 'calculos.js'), T = require(J + 'tabelas.js'), X = require(J + 'textos.js'), B = require(J + 'busca.js'), A = require('assert');
let k = 0; const q = (a, b, e, m) => { k++; A(Math.abs(a - b) <= e, `${m}: ${a} esperado ${b}`); };
q(F.rpm(25, 50), 159.15, .01, 'rpm'); q(F.coneAng(50, 30, 60), 9.4623, 1e-3, 'cone'); q(F.contraponta(40, 36, 100, 200), 4, 1e-9, 'contraponta');
for (const [i, g] of [[0, '1° 29\' 27"'], [1, '1° 25\' 43"'], [2, '1° 25\' 50"'], [3, '1° 26\' 16"'], [4, '1° 29\' 15"'], [5, '1° 30\' 26"'], [6, '1° 29\' 36"']]) { k++; A.equal(C.gms(F.atan(.5 / D.morse[i][2])), g, 'Morse ' + i); }
let r = F.rosca(12, 1.75, 60); q(r.d2, 10.863, 1e-3, 'M12 d2'); q(r.D1, 10.106, 1e-3, 'M12 D1'); q(r.d3, 9.853, 1e-3, 'M12 d3'); r = F.rosca(6, 1, 60); q(r.d2, 5.35, 1e-3, 'M6'); q(r.D1, 4.917, 1e-3, 'M6 D1');
r = F.rosca(20.955, 25.4 / 14, 55); q(r.d2, 19.793, 1e-3, 'G1/2 d2'); q(r.D1, 18.631, 1e-3, 'G1/2 D1'); r = F.rosca(33.249, 25.4 / 11, 55); q(r.d2, 31.77, 1e-3, 'G1 d2'); q(r.D1, 30.291, 1e-3, 'G1 D1');
r = F.trapezoidal(30, 6); q(r.d3, 23, 1e-9, 'Tr30'); q(r.d2, 27, 1e-9, 'Tr30'); q(r.D4, 31, 1e-9, 'Tr30'); r = F.trapezoidal(20, 4); q(r.d3, 15.5, 1e-9, 'Tr20'); q(r.D4, 20.5, 1e-9, 'Tr20');
r = F.npt(21.336, 14); q(r.E0, 19.264, 2e-3, 'NPT 1/2 E0'); q(r.L2, 13.557, .01, 'NPT 1/2 L2'); r = F.npt(33.401, 11.5); q(r.E0, 30.826, 2e-3, 'NPT 1 E0'); q(r.L2, 17.343, .01, 'NPT 1 L2');
// passes de rosca: sempre crescente e termina na altura
for (const P of [.5, 1, 2, 4, 6]) { const h = .6134 * P, l = F.passesRosca(h, h / 4); q(l[l.length - 1][0], h, 1e-9, 'altura final'); let s = 0; l.forEach(([t, x]) => { A(x > 0); s += x; q(t, s, 1e-9, 'soma dos passes'); }); }
// grade: toda combinação usa engrenagens que existem e dá a relação anunciada
for (const P of [.5, .75, 1, 1.5, 2, 3, 4, 6]) for (const o of F.grade(P / 6, D.engDiv)) { k++; const [a, b, c = 1, d = 1] = o.g; q(a * c / (b * d) / (P / 6), 1, .0031, 'grade'); const n = {}; o.g.forEach(x => n[x] = (n[x] || 0) + 1); Object.entries(n).forEach(([x, y]) => A(D.engDiv.filter(z => z == x).length >= y)); }
// divisor: voltas fecham 1 giro; diferencial simulada
for (let z = 2; z <= 400; z++) { const d = F.divisor(z, 40, D.discos); if (d.f !== undefined) q((d.v + (d.f ? d.f / d.n : 0)) * z, 40, 1e-9, 'divisor ' + z); else for (const x of F.diferencial(z, 40, D.discos, D.engDiv)) { const g = x.g, i = g.length === 2 ? g[0] / g[1] : g[0] * g[2] / (g[1] * g[3]); q((x.m.v + (x.m.f ? x.m.f / x.m.n : 0) + Math.sign(x.rel) * i / z) * z, 40, 1e-9, 'diferencial ' + z); } }
r = F.engrenagem(2, 27, 0, 2.25); q(r.De, 58, 1e-9, 'engrenagem'); A.equal(r.fresa, 5); A.equal(F.engrenagem(2, 12, 0, 2.25).fresa, 1); A.equal(F.engrenagem(2, 200, 0, 2.25).fresa, 8); r = F.engrenagem(2, 27, 20, 2.25); q(r.passo, 496.012, .01, 'hélice');
A.deepEqual(D.tol('H7', 30), [0, 21]); A.deepEqual(D.tol('g6', 30), [-20, -7]); A.deepEqual(D.tol('p6', 50), [26, 42]); A.deepEqual(D.tol('k6', 25), [2, 15]);
q(F.ler('1 3/8'), 1.375, 0, 'fração'); q(F.ler('1/2"'), 12.7, 1e-9, 'pol'); A(Number.isNaN(F.ler('12,5,3'))); A(Number.isNaN(F.ler(''))); A(Number.isNaN(F.ler('1.200'))); q(F.ler('0.625'), .625, 0, 'ponto'); q(F.ler('1200,5'), 1200.5, 0, 'mil');
// valores passados de um cálculo para outro chegam iguais, mesmo acima de mil
for (const c of C.K) for (const m of [1, 30]) { const p = C.padrao(c); if (m > 1) for (const f of c.f) if (f.u === 'mm') p[f.k] = String(Math.round(F.ler(f.p) * m)); const o = C.rodar(c, p); for (const x of o.r.ir || []) { const d = C.K.find(y => y.id === x[0]); A(d, x[0]); for (const [q1, v] of Object.entries(x[2])) { const f = d.f.find(y => y.k === q1); k++; A(f && (f.t === 'sel' ? f.o.some(y => y[0] === v) : !Number.isNaN(F.ler(v))), `${c.id}→${x[0]} ${q1}=${v}`); } } }
// novos: ACME 1"-5, redonda Rd 40, medida sobre dentes (tabela: módulo 1, 27 dentes, 3 dentes = 7,7584), rolamento 6205, N7
r = F.acme(25.4, 5.08); q(r.h, 2.79, 1e-9, 'acme h'); q(r.D1, 20.32, 1e-9, 'acme D1'); q(r.b, 1.7538, 2e-3, 'acme ponta (0,0689 pol. pela norma = 1,750)');
r = F.redonda(40, 25.4 / 6); q(r.d3, 35.767, 1e-3, 'Rd40 d3'); q(r.D1, 36.19, 1e-3, 'Rd40 D1'); q(r.D4, 40.423, 1e-3, 'Rd40 D4');
q(F.sobreDentes(1, 27), 7.7584, 1e-3, 'dentes'); q(F.sobreDentes(2, 45), 2 * (2.952 * 4 + 1.476 + .014 * 45), .01, 'dentes 45, Casillas p. 168'); A.equal(F.kDentes(45), 5); A.equal(F.kDentes(28), 4); A.equal(F.kDentes(27), 3);
A.deepEqual(D.tol('N7', 52), [-39, -9]); A.deepEqual(D.tol('js6', 15), [-5.5, 5.5]); A.deepEqual(D.tol('k6', 25), [2, 15]);
for (const x of ['e', 'i']) for (const [d, g] of D['anel' + x]) { k++; const p = Math.abs(d - g) / 2; A(p > .15 && p < 2 && (x === 'e' ? g < d : g > d) && D.anelM[D.anelS(x, d)] > D.anelS(x, d), 'anel ' + x + d); }
// roscas: todo tipo, toda medida, dentro e fora, com qualquer ferramenta. A ferramenta cabe no vão e o filete fecha.
{ const c = C.K.find(x => x.id === 'rosca'); for (const [t, R] of Object.entries(C.R)) R.L.forEach((m, i) => { for (const x of ['e', 'i']) for (const f of ['h', 'm', 'c']) { const p = { ...C.padrao(c), t, q: String(i), x, f, z: '1' }; if (!C.op(c.f[2], p).some(o => o[0] === x) || !C.op(c.f[3], p).some(o => o[0] === f)) continue; const o = C.rodar(c, p); k++; const j = JSON.stringify(o.r) + c.d(o.v, o.r) + (o.r.fer ? require(J + 'desenhos.js').ferramenta(o.r.fer) : ''); A(!o.r.e && !/NaN|undefined|Infinity/.test(j), `${t} ${m.n} ${x}${f} ${o.r.e || ''}`);
  if (!R.con) { const w = C.medidasRosca(t, m.d, m.P); A(w.d3 > 0 && w.d3 <= w.D1 + 1e-9 && w.D1 < m.d && w.D4 >= m.d - 1e-9, `${t} ${m.n} medidas`); if (w.b) { const [ga, gb] = t === 'ser' ? [3, 30] : [R.a / 2, R.a / 2], topo = w.b + w.h * (F.tan(ga) + F.tan(gb)); A(w.b > 0 && topo <= m.P * 1.0001 && topo >= m.P * .45, `${t} ${m.n} vão ${topo} passo ${m.P}`); } } } }); }
{ const c = C.K.find(x => x.id === 'rosca'), R = (t, nome, x = {}) => C.rodar(c, { ...C.padrao(c), t, q: String(C.R[t].L.findIndex(m => m.n.startsWith(nome))), ...x }).r.res.map(l => l.join(' ')).join('|');
  A(/9,85 mm/.test(R('met', 'M12')) && /23 mm/.test(R('tr', 'Tr 30')) && /18,63 mm/.test(R('bsp', 'G 1/2')) && /10,3 mm|10,2/.test(R('met', 'M12', { f: 'c', x: 'i' }))); A(/18 mm \(3 entradas\)/.test(R('tr', 'Tr 30', { z: '3' }))); }
// todas as telas: exemplo sem erro, desenho válido e entradas ruins sempre com aviso
A.equal(C.K.length, 18); const lim = s => !/NaN|undefined|Infinity|∞/.test(s);
for (const c of C.K) { const base = C.padrao(c), sel = c.f.filter(f => f.t === 'sel'), ver = (t, m, ok) => { const o = C.rodar(c, t); k++; A(o.r.e ? !ok : lim(JSON.stringify(o.r) + c.d(o.v, o.r) + c.f.map(f => f.lf ? f.lf(o.v) : '')), `${c.id} ${m} ${o.r.e || ''}`); };
  ver(base, 'exemplo', 1); for (const f of sel) for (const [v] of C.op(f, base)) { let t = { ...base, [f.k]: v }; if (f.muda) Object.assign(t, f.muda(v, t)); for (const g of sel) { const o = C.op(g, t); if (!o.some(x => x[0] === t[g.k])) t[g.k] = o[0][0]; } ver(t, `${f.k}=${v}`, !(c.id === 'rpm' && v === 'int'));
    for (const g of c.f.filter(x => x.t !== 'sel')) for (const w of ['', '0', '-5', 'abc', '99999', '0,001', '1/2', '7']) ver({ ...t, [g.k]: w }, `${f.k}=${v} ${g.k}="${w}"`); } }
{ const c = C.K.find(x => x.id === 'rpm'), o = C.rodar(c, { ...C.padrao(c), o: 'int', D: '20', d: '30' }); A(!o.r.e); q(F.passesRosca(1, .2).reduce((a, x) => a + x[1], 0), 1, 1e-9, 'passes'); }
for (const t of T) for (const l of t.l()) { k++; A(l.length === t.h.length && l.every(x => typeof x === 'string' && !/NaN|undefined/.test(x)), t.id); }
for (const t of T) if (t.calc) { const [i, y] = t.calc.split('/'); A(C.K.some(c => c.id === i) && (!y || C.R[y]), t.id + ' → ' + t.calc); }
for (const c of C.K) { for (const i of c.tb || []) A(T.some(t => t.id === i), c.id + ' tabela ' + i); }
for (const r of Object.values(C.R)) r.tb.forEach(i => A(T.some(t => t.id === i), i));
for (const x of X) { x.calc.forEach(i => A(C.K.some(c => c.id === i), x.id + ' ' + i)); x.tab.forEach(i => A(T.some(t => t.id === i), i)); }
for (const [t, e] of [['m12', 'tab/metrica/10'], ['tr 30x6', 'tab/tr/11'], ['rosca gás 1/2', 'tab/bsp/3'], ['bedame quebrando', 'guia/bedame'], ['cone', 'calc/'], ['trapezoidal', 'calc/rosca/tr'], ['rosca quadrada', 'calc/rosca/quad'], ['anel elastico', 'calc/anel'], ['divisor', 'calc/divisor'], ['tempo de usinagem', 'calc/rpm'], ['rolamento', 'calc/rolamento'], ['peça vibrando', 'guia/vibracao']]) { k++; A(B(t)[0].rota.startsWith(e), t + ' → ' + B(t)[0].rota); }
console.log(k + ' conferências certas');
