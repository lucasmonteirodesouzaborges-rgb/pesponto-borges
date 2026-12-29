// Fórmulas puras do app. Medidas em mm, ângulos em graus. Sem tela, para poder testar.
(function (raiz) {
const R = Math.PI / 180, PI = Math.PI, sen = a => Math.sin(a * R), cos = a => Math.cos(a * R), tan = a => Math.tan(a * R), atan = x => Math.atan(x) / R;
const F = { R, sen, cos, tan, atan };
// ---- corte
F.rpm = (vc, D) => vc * 1000 / (PI * D);
F.vc = (n, D) => PI * D * n / 1000;
F.tempo = (L, f, n, i = 1) => L * i / (f * n);          // min
// ---- formas
F.recartilha = (D, p) => { const n = Math.floor(PI * D / p + 1e-9); return { n, D: n * p / PI }; };
F.poligono = (lados, s) => s / cos(180 / lados);
// ---- cones (ang = metade do ângulo total)
F.coneAng = (D, d, c) => atan((D - d) / (2 * c));
F.contraponta = (D, d, c, L) => (D - d) * L / (2 * c);
// ---- roscas
F.rosca = (d, P, ang) => ang === 55
  ? { h: .640327 * P, hi: .640327 * P, d2: d - .640327 * P, d3: d - 1.280654 * P, D1: d - 1.280654 * P, r: .137329 * P }
  : { h: .613435 * P, hi: .541266 * P, d2: d - .649519 * P, d3: d - 1.226869 * P, D1: d - 1.082532 * P, r: .144338 * P };
F.folgaTr = P => P <= 1.5 ? .15 : P <= 5 ? .25 : P <= 12 ? .5 : 1;
F.trapezoidal = (d, P) => { const ac = F.folgaTr(P), h = P / 2 + ac; return { ac, h, d2: d - P / 2, d3: d - 2 * h, D1: d - P, D4: d + 2 * ac, bico: .366025 * P - .535898 * ac, bicoI: .366025 * P - .535898 * ac }; };
F.serra = (d, P) => ({ h: .867767 * P, hi: .75 * P, d2: d - .75 * P, d3: d - 1.735534 * P, D1: d - 1.5 * P, fundo: .26384 * P - (.867767 - .75) * P * (tan(3) + tan(30)), fundoI: .26384 * P, r: .12427 * P });
F.quadrada = (d, P, f = .25) => ({ h: P / 2 + f / 2, d3: d - P - f, D1: d - P, D4: d + f, larg: P / 2 });
F.acme = (d, P) => { const ac = P >= 2.539 ? .25 : .13, h = P / 2 + ac; return { ac, h, d2: d - P / 2, d3: d - 2 * h, D1: d - P, D4: d + 2 * ac, b: .3707 * P - 2 * ac * tan(14.5) }; };
F.redonda = (d, P) => ({ h: P / 2, hi: P / 2, d2: d - P / 2, d3: d - P, D1: d - .9 * P, D4: d + .1 * P, r: .238507 * P });
F.helice = (P, z, d2) => atan(P * z / (PI * d2));
F.passesRosca = (h, a1, min = .03) => { // área de cavaco constante: profundidade cresce com a raiz do passe
  const N = Math.max(1, Math.ceil((h / a1) ** 2 - 1e-9)), l = []; let ant = 0;
  for (let i = 1; i <= N; i++) { let x = h * Math.sqrt(i / N); if (x - ant < min) x = ant + min; if (x > h - 1e-9 || h - x < min / 2) x = h; l.push([x, x - ant]); ant = x; if (x === h) break; }
  if (ant < h) l.push([h, h - ant]);
  return l;
};
F.npt = (D, n) => { const P = 25.4 / n, E0 = D - (.05 * D / 25.4 + 1.1) * P, L2 = (.8 * D / 25.4 + 6.8) * P; return { P, E0, L2, ponta: E0 + .8 * P, raiz: E0 - .8 * P, h: .8 * P }; };
// Engrenagens da grade: rel = passo desejado / passo obtido com relação 1:1
F.grade = (rel, eng, folga = 15, lim = .003) => {
  const s = [...eng].sort((a, b) => a - b), out = [], q = {}; s.forEach(x => q[x] = (q[x] || 0) + 1);
  const u = Object.keys(q).map(Number), tem = l => { const c = {}; return l.every(x => (c[x] = (c[x] || 0) + 1) <= q[x]); };
  const add = (g, i) => { const er = Math.abs(i / rel - 1); if (er < lim) out.push({ g, i, er }); };
  for (const a of u) for (const b of u) if (tem([a, b])) add([a, b], a / b);
  if (!out.some(o => o.er < 1e-9)) for (const a of u) for (const b of u) { if (b === a && q[a] < 2) continue;
    for (const c of u) { const alvo = a * c / (b * rel); let k = 0; while (k < u.length && u[k] < alvo) k++;
      for (const d of [u[k - 1], u[k]]) if (d && tem([a, b, c, d]) && a + b >= c + folga && c + d >= b + folga) add([a, b, c, d], a * c / (b * d)); } }
  const v = new Set();
  return out.sort((x, y) => Math.round((x.er - y.er) * 1e9) || x.g.length - y.g.length || Math.max(...x.g) / Math.min(...x.g) - Math.max(...y.g) / Math.min(...y.g))
    .filter(o => { const k = o.g.length === 2 ? o.g.join() : [o.g[0], o.g[2]].sort() + '|' + [o.g[1], o.g[3]].sort(); return v.has(k) ? 0 : v.add(k); }).slice(0, 6);
};
// ---- apoio
F.fracao = (mm, den = 64) => { const t = Math.round(mm / 25.4 * den); let i = Math.floor(t / den), n = t % den, d = den; while (n && n % 2 === 0) { n /= 2; d /= 2; } return { txt: (i || !n ? i : '') + (i && n ? ' ' : '') + (n ? n + '/' + d : '') + '"', mm: t / den * 25.4 }; };
// Lê "12,5", "1/2", "1 3/8" ou qualquer um com " no final (polegada vira mm)
F.milhar = s => /^\s*[1-9]\d{0,2}(\.\d{3})+(,\d*)?/.test(String(s ?? ''));
F.ler = s => { if (F.milhar(s)) return NaN; s = String(s ?? '').trim().replace(',', '.'); const pol = /("|”|pol)$/.test(s); s = s.replace(/("|”|pol)$/, '').trim();
  const m = s.match(/^(-)?(?:(\d+)[ \-]+)?(\d+)\/(\d+)$/); let v = m ? (m[1] ? -1 : 1) * ((+m[2] || 0) + m[3] / m[4]) : /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? +s : NaN; return pol ? v * 25.4 : v; };
F.peso = (forma, a, b, L, ro) => { const A = { redonda: PI * a * a / 4, tubo: PI * (a * a - b * b) / 4, quadrada: a * a, sextavada: a * a * Math.sqrt(3) / 2, chata: a * b }[forma]; return { A, kg: A * L * ro / 1e6 }; };
// medida sobre k dentes, engrenagem reta de 20°
F.kDentes = z => Math.max(2, Math.ceil(z / 9 - 1e-9));
F.sobreDentes = (m, z) => m * cos(20) * ((F.kDentes(z) - .5) * PI + z * (tan(20) - 20 * R));
raiz.F = F; if (typeof module !== 'undefined') module.exports = F;
})(typeof window !== 'undefined' ? window : globalThis);
(function (raiz) { const F = raiz.F || module.exports, R = Math.PI / 180, R0 = R;
F.divisor = (z, k, discos) => { const v = Math.floor(k / z), r = k % z; if (!r) return { v, f: 0, op: [] }; const op = discos.filter(n => Number.isInteger(r * n / z)).map(n => [r * n / z, n]); return op.length ? { v, f: op[0][0], n: op[0][1], op } : { v, op }; };
// Diferencial: divide-se por z2 (próximo, divisível) e as engrenagens corrigem. rel = k*(z2-z)/z2
F.diferencial = (z, k, discos, eng) => { const l = []; for (let d = 1; d <= 12; d++) for (const z2 of [z + d, z - d]) { if (z2 < 2) continue; const m = F.divisor(z2, k, discos); if (m.f === undefined) continue; const rel = k * (z2 - z) / z2, g = F.grade(Math.abs(rel), eng, 0).find(o => o.er < 1e-9); if (g) l.push({ z2, m, rel, g: g.g }); } return l.slice(0, 3); };
// Sem-fim (perfil reto no plano do eixo) e coroa. Casillas p. 184, 185 e 189; folga no fundo c = 0,2 x módulo (0,167 no livro)
F.semfim = (m, z1, z2, de1, E = 0, ang = 40, c = .2) => { const p = Math.PI * m, d1 = de1 - 2 * m, h = (2 + c) * m, d2 = m * z2, E0 = (d1 + d2) / 2, x = E ? (E - E0) / m : 0, garg = d2 + 2 * m * (1 + x), lv = z1 <= 2 ? 2.38 * p + 6 : 2.15 * p + 5, lm = (z1 <= 2 ? .75 : .67) * de1;
  return { p, L: p * z1, d1, h, df1: de1 - 2 * h, gama: Math.atan(m * z1 / d1) / R, d2, E: E || E0, x, garg, pe: garg - 2 * h, raio: d1 / 2 - m, ext: garg + (z1 <= 2 ? 1.5 : 1) * m, larg: Math.min(lv, lm), curta: lv > lm, comp: p * (4.5 + z2 / 50), ponta: p / 2 - 2 * (1 + c) * m * Math.tan(ang / 2 * R), car: de1 + 2 * c * m }; };
// Avanço da ferramenta de raio R desde o primeiro toque, na borda da garganta, até a distância entre centros E.
// rb = raio que arredonda a borda, gama = inclinação da ferramenta. Com borda viva e gama 0: externo ÷ 2 + √(R² − xe²) − E
F.cursoCoroa = (g, R, gama = 0, rb = 0) => { const e2 = g.ext / 2, yc = e2 - rb, xc = Math.sqrt(Math.max(0, (g.raio + rb) ** 2 - (g.E - yc) ** 2)), xt = g.raio * xc / (g.raio + rb), c = Math.cos(gama * R0), s = Math.sin(gama * R0), lim = Math.min(R, g.larg / 2 / c), y = x => { const a = x < g.raio ? g.E - Math.sqrt(g.raio ** 2 - x * x) : e2; return Math.min(e2, a, rb && x > xt && x < xc ? yc + Math.sqrt(rb * rb - (xc - x) ** 2) : e2); };
  let m = 0, xm = 0; for (let i = 0; i <= 4000; i++) { const u = lim * i / 4000, x = u * c, C = Math.sqrt(y(x) ** 2 - (u * s) ** 2) + Math.sqrt(Math.max(0, R * R - u * u)); if (C > m) { m = C; xm = x; } } return { curso: m - g.E, x: xm }; };
// w = largura da castanha no contato (fórmula de Klotz; w = 0 é a do Machinery's Handbook)
// Calço sob uma castanha da placa de 3 para dar excentricidade e na peça de diâmetro D. Castanha estreita (contato em linha) ou larga e plana (tangente)
F.calco = (e, D, larga) => { const w = +larga || 0, r3 = Math.sqrt(3); return larga === true || w >= e * r3 ? 1.5 * e : 1.5 * e - D / 2 + .5 * Math.sqrt(D * D - 3 * e * e + 2 * e * w * r3 - w * w); };
// Largura do vão entre dentes (evolvente de 20°) da ponta da ferramenta até o externo: [altura, largura]
F.vao = (m, z, k = 2.25, pts = 6) => { const inv = a => Math.tan(a) - a, a0 = 20 * R, rp = m * z / 2, rb = rp * Math.cos(a0), rf = rp - (k - 1) * m, meio = r => Math.PI / (2 * z) - inv(a0) + (r > rb ? inv(Math.acos(rb / r)) : 0), larg = r => 2 * r * Math.sin(meio(r)); return { pe: larg(rf), prim: larg(rp), topo: larg(rp + m), em: h => larg(rf + h), l: Array.from({ length: pts + 1 }, (_, i) => { const h = k * m * i / pts; return [h, larg(rf + h)]; }) }; };
F.engrenagem = (m, z, b, fat) => { const c = Math.cos(b * R), Dp = m * z / c, zv = z / c ** 3, l = [[135,8],[55,7],[35,6],[26,5],[21,4],[17,3],[14,2],[12,1]].find(x => Math.round(zv) >= x[0]); return { Dp, De: Dp + 2 * m, h: fat * m, Di: Dp + 2 * m - 2 * fat * m, zv, fresa: l ? l[1] : null, passo: b ? Math.PI * Dp / Math.tan(b * R) : null }; };
})(typeof window !== 'undefined' ? window : globalThis);
