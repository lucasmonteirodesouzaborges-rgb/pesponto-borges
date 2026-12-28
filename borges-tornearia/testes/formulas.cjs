// Confere as contas contra valores publicados ou calculados à mão. Rodar: npm test
const J = '../www/js/', F = require(J + 'formulas.js'), D = require(J + 'dados.js'), C = require(J + 'calculos.js'), T = require(J + 'tabelas.js'), X = require(J + 'textos.js'), B = require(J + 'busca.js'), A = require('assert');
let k = 0; const q = (a, b, e, m) => { k++; A(Math.abs(a - b) <= e, `${m}: ${a} esperado ${b}`); };
q(F.rpm(25, 50), 159.15, .01, 'rpm'); q(F.coneAng(50, 30, 60), 9.4623, 1e-3, 'cone'); q(F.contraponta(40, 36, 100, 200), 4, 1e-9, 'contraponta');
for (const [i, g] of [[0, '1° 29\' 27"'], [1, '1° 25\' 43"'], [2, '1° 25\' 50"'], [3, '1° 26\' 16"'], [4, '1° 29\' 15"'], [5, '1° 30\' 26"'], [6, '1° 29\' 36"']]) { k++; A.equal(C.gms(F.atan(.5 / D.morse[i][2])), g, 'Morse ' + i); }
let r = F.rosca(12, 1.75, 60); q(r.d2, 10.863, 1e-3, 'M12 d2'); q(r.D1, 10.106, 1e-3, 'M12 D1'); q(r.d3, 9.853, 1e-3, 'M12 d3'); r = F.rosca(6, 1, 60); q(r.d2, 5.35, 1e-3, 'M6'); q(r.D1, 4.917, 1e-3, 'M6 D1');
r = F.rosca(20.955, 25.4 / 14, 55); q(r.d2, 19.793, 1e-3, 'G1/2 d2'); q(r.D1, 18.631, 1e-3, 'G1/2 D1'); r = F.rosca(33.249, 25.4 / 11, 55); q(r.d2, 31.77, 1e-3, 'G1 d2'); q(r.D1, 30.291, 1e-3, 'G1 D1');
r = F.trapezoidal(30, 6); q(r.d3, 23, 1e-9, 'Tr30'); q(r.d2, 27, 1e-9, 'Tr30'); q(r.D4, 31, 1e-9, 'Tr30'); r = F.trapezoidal(20, 4); q(r.d3, 15.5, 1e-9, 'Tr20'); q(r.D4, 20.5, 1e-9, 'Tr20');
r = F.npt(21.336, 14); q(r.E0, 19.264, 2e-3, 'NPT 1/2 E0'); q(r.L2, 13.557, .01, 'NPT 1/2 L2'); r = F.npt(33.401, 11.5); q(r.E0, 30.826, 2e-3, 'NPT 1 E0'); q(r.L2, 17.343, .01, 'NPT 1 L2');
r = F.arames(2.5, 60); q(18.376 + r.C(1.4434), 20.541, 1e-3, 'arames'); q(F.arames(1, 55).C(1), 3.1657 - .9605, 1e-3, 'arames 55');
// excêntrico: simula as três castanhas e mede o centro
for (const [d, e] of [[50, 5], [80, 12], [30, 2]]) { const x = F.calcoExcentrico(d, e), R = d / 2, c2 = e / 2 + Math.sqrt(R * R - .75 * e * e); q(R - e + x, c2, 1e-9, 'castanhas na mesma distância'); }
q(F.esfera(40, 20), 40, 1e-9, 'esfera'); q(F.esfera(40, F.pescoco(40, 16)), 16, 1e-6, 'pescoço');
// roletes e esferas: monta um cone conhecido e recupera
{ const a = 7, d = 40, w = 8, H = 30, M = h => d + 2 * (h * F.tan(a)) + w * (1 + 1 / F.tan((90 - a) / 2)); r = F.roletes(M(0), M(H), H, w); q(r.a, a, 1e-9, 'roletes'); q(r.d, d, 1e-9, 'roletes d'); }
{ const a = 9, Db = 60, z = x => (Db / 2 - x / F.cos(a)) / F.tan(a), g = 20, p = 14; r = F.esferasCone(2 * g, 2 * p, z(g) - g, z(p) - p); q(r.a, a, 1e-9, 'esferas'); q(r.D, Db, 1e-9, 'esferas D'); }
// passes de rosca: sempre crescente e termina na altura
for (const P of [.5, 1, 2, 4, 6]) { const h = .6134 * P, l = F.passesRosca(h, h / 4); q(l[l.length - 1][0], h, 1e-9, 'altura final'); let s = 0; l.forEach(([t, x]) => { A(x > 0); s += x; q(t, s, 1e-9, 'soma dos passes'); }); }
// grade: toda combinação usa engrenagens que existem e dá a relação anunciada
for (const P of [.5, .75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 25.4 / 11, 25.4 / 14, 25.4 / 19]) for (const o of F.grade(P / 6, D.maquina.eng)) { k++; const [a, b, c = 1, d = 1] = o.g; q(a * c / (b * d) / (P / 6), 1, .0031, 'grade'); const n = {}; o.g.forEach(x => n[x] = (n[x] || 0) + 1); Object.entries(n).forEach(([x, y]) => A(D.maquina.eng.filter(z => z == x).length >= y)); }
// divisor: voltas fecham 1 giro; diferencial simulada
for (let z = 2; z <= 400; z++) { const d = F.divisor(z, 40, D.discos); if (d.f !== undefined) q((d.v + (d.f ? d.f / d.n : 0)) * z, 40, 1e-9, 'divisor ' + z); else for (const x of F.diferencial(z, 40, D.discos, D.engDiv)) { const g = x.g, i = g.length === 2 ? g[0] / g[1] : g[0] * g[2] / (g[1] * g[3]); q((x.m.v + (x.m.f ? x.m.f / x.m.n : 0) + Math.sign(x.rel) * i / z) * z, 40, 1e-9, 'diferencial ' + z); } }
r = F.engrenagem(2, 27, 0, 2.25); q(r.De, 58, 1e-9, 'engrenagem'); A.equal(r.fresa, 5); A.equal(F.engrenagem(2, 12, 0, 2.25).fresa, 1); A.equal(F.engrenagem(2, 200, 0, 2.25).fresa, 8); r = F.engrenagem(2, 27, 20, 2.25); q(r.passo, 496.012, .01, 'hélice');
A.deepEqual(D.tol('H7', 30), [0, 21]); A.deepEqual(D.tol('g6', 30), [-20, -7]); A.deepEqual(D.tol('p6', 50), [26, 42]); A.deepEqual(D.tol('k6', 25), [2, 15]);
q(F.ler('1 3/8'), 1.375, 0, 'fração'); q(F.ler('1/2"'), 12.7, 1e-9, 'pol'); A(Number.isNaN(F.ler('12,5,3'))); A(Number.isNaN(F.ler(''))); A(Number.isNaN(F.ler('1.200'))); q(F.ler('0.625'), .625, 0, 'ponto'); q(F.ler('1200,5'), 1200.5, 0, 'mil');
// valores passados de um cálculo para outro chegam iguais, mesmo acima de mil
for (const c of C.K) for (const m of [1, 30]) { const p = C.padrao(c); if (m > 1) for (const f of c.f) if (f.u === 'mm') p[f.k] = String(Math.round(F.ler(f.p) * m)); const o = C.rodar(c, p, D.maquina); for (const x of o.r.ir || []) { const d = C.K.find(y => y.id === x[0]); A(d, x[0]); for (const [q1, v] of Object.entries(x[2])) { const f = d.f.find(y => y.k === q1); k++; A(f && (f.t === 'sel' ? f.o.some(y => y[0] === v) : !Number.isNaN(F.ler(v))), `${c.id}→${x[0]} ${q1}=${v}`); } } }
// todas as telas: exemplo sem erro, desenho válido e entradas ruins sempre com aviso
for (const c of C.K) { const p = C.padrao(c), lim = s => !/NaN|undefined|Infinity|∞/.test(s); let o = C.rodar(c, p, D.maquina); A(!o.r.e, c.id + ' ' + o.r.e); A(lim(JSON.stringify(o.r) + c.d(o.v, o.r)), c.id);
  const sel = c.f.filter(f => f.t === 'sel'); for (const f of sel) for (const [v] of f.o) { const t = { ...p, [f.k]: v, ...(f.set && f.set(v)) }; o = C.rodar(c, t, D.maquina); k++; A(o.r.e || lim(JSON.stringify(o.r) + c.d(o.v, o.r)), `${c.id} ${f.k}=${v}`); }
  for (const f of c.f.filter(f => f.t !== 'sel')) for (const v of ['', '0', '-5', 'abc', '99999', '0,001', '1/2']) { o = C.rodar(c, { ...p, [f.k]: v }, D.maquina); k++; A(o.r.e || lim(JSON.stringify(o.r) + c.d(o.v, o.r)), `${c.id} ${f.k}="${v}"`); } }
for (const t of T) for (const l of t.l()) { k++; A(l.length === t.h.length && l.every(x => typeof x === 'string' && !/NaN|undefined/.test(x)), t.id); }
for (const x of X) { x.calc.forEach(i => A(C.K.some(c => c.id === i), i)); x.tab.forEach(i => A(T.some(t => t.id === i), i)); }
for (const [t, e] of [['m12', 'tab/metrica/10'], ['tr 30x6', 'tab/tr/11'], ['rosca gás 1/2', 'tab/bsp/3'], ['bedame quebrando', 'guia/bedame'], ['cone', 'calc/'], ['peça vibrando', 'guia/vibracao']]) { k++; A(B(t)[0].rota.startsWith(e), t + ' → ' + B(t)[0].rota); }
console.log(k + ' conferências certas');
