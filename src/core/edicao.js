// Editor de pontos: edições feitas por trecho de uma costura, guardadas no projeto (proj.edicoes).
// Cada edição: { id, inst (peça na mesa), costura (nº da costura dentro da peça, a partir de 0),
//   n (quantos pontos a costura tinha quando foi feita: se mudar, a edição fica "desatualizada"),
//   de, ate (índices dos pontos, a partir de 0), tipo: 'vel' | 'pular' | 'mover', vel, dx, dy, arremate }
// O DST não leva velocidade: 'vel' vai para a lista de ajustes do painel e para a ficha.
import { dist } from './geom.js';

export const TIPOS_EDICAO = { vel: 'velocidade', pular: 'não costurar', mover: 'mover' };

export function descreverEdicao(e) {
  const pts = e.de === e.ate ? `ponto ${e.de + 1}` : `pontos ${e.de + 1} a ${e.ate + 1}`;
  if (e.tipo === 'vel') return `${pts}: ${e.vel ? `velocidade ${e.vel}` : 'velocidade normal'}`;
  if (e.tipo === 'pular') return e.de === e.ate ? `${pts}: tirar o ponto` : `${pts}: não costurar (corta a linha e salta)`;
  const f = (v) => (v > 0 ? '+' : '') + Number(v).toFixed(1).replace('.', ',');
  return `${pts}: mover X ${f(e.dx)} mm, Y ${f(e.dy)} mm`;
}

// Aplica as edições de UMA costura. q = {stitches (já na mesa), inst, idx}.
// Devolve { partes: [{stitches, orig, vel}], movidos: [índices na costura original], desatualizadas: [edições] }
// orig[i] = índice do ponto na costura original (para o editor achar o ponto de volta).
export function aplicarNaCostura(q, edicoes) {
  const n = q.stitches.length;
  const minhas = (edicoes || []).filter((e) => e.inst === q.inst.id && e.costura === q.idx);
  const desatualizadas = minhas.filter((e) => e.n !== n || e.de < 0 || e.ate >= n || e.de > e.ate);
  const validas = minhas.filter((e) => !desatualizadas.includes(e));
  const pts = q.stitches.map((p) => [p[0], p[1]]);
  const vel = new Array(n).fill(null);
  const movidos = new Set();
  const pular = [];
  for (const e of validas) {
    if (e.tipo === 'mover') for (let i = e.de; i <= e.ate; i++) { pts[i] = [pts[i][0] + (e.dx || 0), pts[i][1] + (e.dy || 0)]; movidos.add(i); }
    else if (e.tipo === 'vel') for (let i = e.de; i <= e.ate; i++) vel[i] = e.vel || null;
    else if (e.tipo === 'pular') pular.push(e);
  }
  // trechos pulados: costura até "de", corta, salta para "ate" e continua (pontos do meio saem)
  const fora = new Array(n).fill(false), tirar = new Array(n).fill(false), quebra = new Array(n).fill(false), arr = new Array(n).fill(true);
  const novoFim = new Array(n).fill(false), novoIni = new Array(n).fill(false); // pontas criadas por um trecho pulado
  for (const e of pular) {
    for (let i = e.de + 1; i < e.ate; i++) fora[i] = true;
    if (e.de === e.ate) tirar[e.de] = true; else { quebra[e.ate] = true; novoFim[e.de] = true; novoIni[e.ate] = true; } // ponto único: só tira o ponto, a costura segue
    if (e.arremate === false) { arr[e.de] = false; arr[e.ate] = false; }
  }
  const partes = [];
  let cur = null;
  for (let i = 0; i < n; i++) {
    if (fora[i]) { if (cur) { partes.push(cur); cur = null; } continue; }
    if (tirar[i]) continue;
    if (quebra[i] && cur) { partes.push(cur); cur = null; }
    if (!cur) cur = { orig: [] };
    cur.orig.push(i);
  }
  if (cur) partes.push(cur);
  const out = partes.filter((p) => p.orig.length >= 2).map((p) => {
    let orig = p.orig.slice();
    // arremate (vai e volta de 2 pontos) nas pontas novas criadas pelo "não costurar"
    const inicioNovo = novoIni[orig[0]] && arr[orig[0]] && orig.length >= 3;
    const fimNovo = novoFim[orig[orig.length - 1]] && arr[orig[orig.length - 1]] && orig.length >= 3;
    if (inicioNovo) orig = [orig[0], orig[1], orig[2], orig[1], ...orig];
    if (fimNovo) { const L = orig.length; orig = [...orig, orig[L - 2], orig[L - 3], orig[L - 2], orig[L - 1]]; }
    return { stitches: orig.map((i) => pts[i]), orig, vel: orig.map((i) => vel[i]) };
  });
  return { partes: out, movidos: [...movidos], desatualizadas };
}

// maior distância entre pontos seguidos (para avisar ponto comprido depois de mover)
export function maiorPasso(st) {
  let m = 0;
  for (let i = 1; i < st.length; i++) m = Math.max(m, dist(st[i - 1], st[i]));
  return m;
}
