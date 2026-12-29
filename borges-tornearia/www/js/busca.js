// Busca offline em cálculos, tabelas (linha por linha) e textos.
(function (raiz) {
const no = typeof module !== 'undefined', C = no ? require('./calculos.js') : raiz.Cal, T = no ? require('./tabelas.js') : raiz.Tab, X = no ? require('./textos.js') : raiz.Txt, B = no ? require('./livro.js') : raiz.Livro;
const lim = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[“”"′″°?!()]/g, ' ').replace(/(\d)\.(\d)/g, '$1,$2').replace(/(\d)\s*[x×]\s*(\d)/g, '$1 $2').replace(/\s-\s|[–·:;]/g, ' ');
const vaz = new Set('a o as os um uma de do da dos das em no na nos nas para pra por com que qual quais como e ou eu quero preciso fazer faco calcular calculo tabela saber medida medidas sobre meu minha se x mm sao esta estou fica ficando quando porque uso usar devo tem ter quanto quantos'.split(' '));
const sin = { peao: 'pinhao', renania: 'caracol', motoredutor: 'motorredutor', motorredutores: 'motorredutor', nc: 'unc', nf: 'unf', ww: 'bsw', gas: 'bsp', gic: 'jic', ansi: 'asa', anise: 'asa', anse: 'asa', inch: 'polegada', pol: 'polegada', mandrilar: 'interno', seeger: 'elastico', trava: 'elastico', circlip: 'elastico', oring: "o'ring", diagonal: 'quadrado', fresadora: 'fresa', tempo: 'rpm', sangrar: 'bedame', vibrando: 'vibra', trepidando: 'vibra', trapezio: 'trapezoidal', trapezional: 'trapezoidal', rotacao: 'rpm', giro: 'rpm', esmeril: 'afiar', hexagono: 'sextavado', inclinar: 'carro', wisner: 'whitworth' };
const pal = s => lim(s).split(/\s+/).map(w => w.replace(/^[,.]+|[,.]+$/g, '')).filter(w => w && !vaz.has(w)), raizP = w => w.length > 5 ? w.replace(/(oes|ais|eis|res|es|s)$/, '') : w.replace(/s$/, '');
const I = [];
C.K.forEach(c => I.push({ tipo: 'Cálculo', rota: 'calc/' + c.id, t: c.t, a: pal(c.t), b: pal(c.tags + ' ' + c.f.map(f => f.l).join(' ')), c: pal(c.como.join(' ')) }));
Object.entries(C.R).forEach(([k, r]) => I.push({ tipo: 'Cálculo', rota: 'calc/rosca/' + k, t: 'Rosca: ' + r.t, a: pal('rosca ' + r.t), b: pal(k + ' filete ferramenta altura passo fundo macho broca'), c: [] }));
T.forEach(t => { I.push({ tipo: 'Tabela', rota: 'tab/' + t.id, t: t.t, a: pal(t.t), b: pal(t.tags + ' ' + t.h.join(' ')), c: [] }); if (!['avanco', 'vc', 'angulos'].includes(t.id) && (/^divisor\d/.test(t.id) || t.l().length > 100 && t.id !== 'divisor')) return; t.l().forEach((l, i) => I.push({ tipo: 'Linha', rota: `tab/${t.id}/${i}`, t: l[0], sub: t.t, linha: l, h: t.h, a: pal(l[0]), b: pal(t.t + ' ' + t.tags), c: [], n: 1 })); });
X.forEach(x => I.push({ tipo: 'Guia', rota: 'guia/' + x.id, t: x.t, a: pal(x.t), b: pal(x.tags), c: pal(x.p.join(' ')), trecho: x.p[0] }));
B.t.forEach(x => I.push({ tipo: 'Casillas', rota: 'livro/' + x.id, t: x.t, pg: x.pg, a: pal(x.t), b: pal(x.tags), c: pal(x.p.join(' ') + ' ' + (x.tb ? x.tb.l.map(l => l.filter(y => !/^[\d,. /]+$/.test(y)).join(' ')).join(' ') : '')), trecho: x.p[0] }));
B.n.forEach((x, i) => !/^livro/.test(x.ir) && I.push({ tipo: 'Índice', rota: x.ir || 'indice/' + i, t: x.t, pg: x.pg, a: pal(x.t), b: [], c: [], ix: 1 }));
I.push({ tipo: 'Orçamento', rota: 'desenho', t: 'Ler desenho da peça', a: pal('ler desenho projeto arquivo'), b: pal('dxf step cad autocad solidworks upload tempo orçamento'), c: [] });
I.push({ tipo: 'Orçamento', rota: 'hora', t: 'Calcular a hora-máquina', a: pal('custo hora máquina'), b: pal('depreciação energia operador gastos fixos lucro preço'), c: [] });
I.push({ tipo: 'Orçamento', rota: 'orcamento', t: 'Orçamento de usinagem', a: pal('orçamento usinagem'), b: pal('tempo hora máquina preço valor custo cobrar setup cotação cliente'), c: [] });
const casa = (q, w) => q === w ? 1 : /\d/.test(q) ? 0 : (q.length >= 3 && w.startsWith(raizP(q))) || (w.length >= 5 && raizP(w) === raizP(q)) ? .8 : q.length >= 5 && w.length >= 5 && dist1(q, w) ? .5 : 0;
const dist1 = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i); };
const buscar = (txt, max = 30) => {
  const q = [...new Set(pal(txt.replace(/\b(tr|m|g|r)\s+(?=\d)/gi, (m, l) => /^m$/i.test(l) ? 'm' : l + ' ')))]; if (!q.length) return [];
  const out = []; for (const it of I) { let s = 0, ac = 0; for (const w0 of q) { const alt = sin[w0] ? [w0, sin[w0]] : [w0]; let m = 0; for (const w of alt) for (const [l, p] of [[it.a, 10], [it.b, 5], [it.c, 1]]) for (const x of l) m = Math.max(m, casa(w, x) * p); if (m) ac++; s += m; }
    if (!ac) continue; if (it.n && ac < q.length) continue; if (it.n && !q.some(w => it.a.includes(w))) continue; s = s / q.length * (ac / q.length) ** 2; if (it.ix) s *= .6; if (it.n) s *= it.a.every(w => q.includes(w)) ? 1.3 : .9; if (s >= .5) out.push({ ...it, s }); }
  out.sort((a, b) => b.s - a.s); let k = 0; const ja = new Set(); return out.filter(o => !ja.has(o.rota) && ja.add(o.rota) && (!o.n || ++k <= 8)).slice(0, max); };
raiz.Busca = buscar; if (no) module.exports = buscar;
})(typeof window !== 'undefined' ? window : globalThis);
