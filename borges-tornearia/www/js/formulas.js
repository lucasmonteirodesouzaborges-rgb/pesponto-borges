// Fórmulas puras do app. Medidas em mm, ângulos em graus. Sem tela, para poder testar.
(function (raiz) {
const R = Math.PI / 180, PI = Math.PI, sen = a => Math.sin(a * R), cos = a => Math.cos(a * R), tan = a => Math.tan(a * R), atan = x => Math.atan(x) / R;
const F = { R, sen, cos, tan, atan };
// ---- corte
F.rpm = (vc, D) => vc * 1000 / (PI * D);
F.vc = (n, D) => PI * D * n / 1000;
F.rpmMaquina = (ideal, lista) => { const l = [...lista].sort((a, b) => a - b), m = l.filter(x => x <= ideal + 1e-9); return m.length ? { n: m[m.length - 1] } : { n: l[0], acima: true }; };
F.rz = (f, re) => f * f / (8 * re) * 1000;              // µm
F.avancoRz = (rz, re) => Math.sqrt(8 * re * rz / 1000);
F.tempo = (L, f, n, i = 1) => L * i / (f * n);          // min
F.passes = (D0, D1, ap, sob) => { // ap e sobremetal no raio
  const total = (D0 - D1) / 2, desb = Math.max(0, total - sob), n = Math.ceil(desb / ap - 1e-9), a = n ? desb / n : 0, l = [];
  for (let i = 1; i <= n; i++) l.push(D0 - 2 * a * i);
  if (total - desb > 1e-9) l.push(D1);
  return { total, n, a, acab: total - desb, l };
};
F.potencia = ({ vc, ap, f, kc1, mc, kr = 90, rend = .75 }) => { const h = f * sen(kr), kc = kc1 * h ** -mc, Fc = kc * ap * f, P = Fc * vc / 60000; return { kc, Fc, P, motor: P / rend, cv: P / rend / .7355 }; };
F.torque = (kW, n) => 9550 * kW / n;
// ---- formas
F.calcoExcentrico = (D, e) => 1.5 * e - D / 2 + Math.sqrt(D * D / 4 - .75 * e * e);
F.esfera = (D, z) => 2 * Math.sqrt(Math.max(0, D * D / 4 - (D / 2 - z) ** 2));          // diâmetro a z da ponta
F.pescoco = (D, d) => D / 2 + Math.sqrt(D * D / 4 - d * d / 4);                          // ponta até o pescoço
F.cantoRaio = (D, r, z) => D - 2 * (r - Math.sqrt(Math.max(0, r * r - (r - z) ** 2)));   // z a partir da face
F.recartilha = (D, p) => { const n = Math.floor(PI * D / p + 1e-9); return { n, D: n * p / PI }; };
F.poligono = (lados, s) => s / cos(180 / lados);
// ---- cones (ang = metade do ângulo total)
F.coneAng = (D, d, c) => atan((D - d) / (2 * c));
F.contraponta = (D, d, c, L) => (D - d) * L / (2 * c);
F.roletes = (M1, M2, H, w) => { const a = atan((M2 - M1) / (2 * H)); return { a, d: M1 - w * (1 + 1 / tan((90 - a) / 2)) }; };
F.esferasCone = (dg, dp, hg, hp) => { const r1 = dg / 2, r2 = dp / 2, C = hp + r2 - hg - r1, s = (r1 - r2) / C; if (!(C > 0) || !(s > 0 && s < 1)) return null; const a = Math.asin(s) / R; return { a, C, D: 2 * (r1 / cos(a) + (hg + r1) * tan(a)) }; };
F.seno = (L, a) => L * sen(a);
// ---- roscas
F.rosca = (d, P, ang) => ang === 55
  ? { h: .640327 * P, hi: .640327 * P, d2: d - .640327 * P, d3: d - 1.280654 * P, D1: d - 1.280654 * P, r: .137329 * P }
  : { h: .613435 * P, hi: .541266 * P, d2: d - .649519 * P, d3: d - 1.226869 * P, D1: d - 1.082532 * P, r: .144338 * P };
F.folgaTr = P => P <= 1.5 ? .15 : P <= 5 ? .25 : P <= 12 ? .5 : 1;
F.trapezoidal = (d, P) => { const ac = F.folgaTr(P), h = P / 2 + ac; return { ac, h, d2: d - P / 2, d3: d - 2 * h, D1: d - P, D4: d + 2 * ac, bico: .366025 * P - .535898 * ac, bicoI: .366025 * P - .535898 * ac }; };
F.serra = (d, P) => ({ h: .867767 * P, hi: .75 * P, d2: d - .75 * P, d3: d - 1.735534 * P, D1: d - 1.5 * P, fundo: .26384 * P });
F.quadrada = (d, P, f = .25) => ({ h: P / 2 + f / 2, d3: d - P - f, D1: d - P, D4: d + f, larg: P / 2 });
F.helice = (P, z, d2) => atan(P * z / (PI * d2));
F.passesRosca = (h, a1, min = .03) => { // área de cavaco constante: profundidade cresce com a raiz do passe
  const N = Math.max(1, Math.ceil((h / a1) ** 2 - 1e-9)), l = []; let ant = 0;
  for (let i = 1; i <= N; i++) { let x = h * Math.sqrt(i / N); if (x - ant < min) x = ant + min; if (x > h - 1e-9 || h - x < min / 2) x = h; l.push([x, x - ant]); ant = x; if (x === h) break; }
  if (ant < h) l.push([h, h - ant]);
  return l;
};
F.arames = (P, ang) => { const m = ang / 2; return { ideal: P / (2 * cos(m)), min: null, C: w => w * (1 + 1 / sen(m)) - P / (2 * tan(m)) }; };
F.npt = (D, n) => { const P = 25.4 / n, E0 = D - (.05 * D / 25.4 + 1.1) * P, L2 = (.8 * D / 25.4 + 6.8) * P; return { P, E0, L2, ponta: E0 + .8 * P, raiz: E0 - .8 * P, h: .8 * P }; };
// Engrenagens da grade: rel = passo desejado / passo obtido com relação 1:1
F.grade = (rel, eng, folga = 15) => {
  const s = [...eng].sort((a, b) => a - b), out = [], q = {}; s.forEach(x => q[x] = (q[x] || 0) + 1);
  const u = Object.keys(q).map(Number), tem = l => { const c = {}; return l.every(x => (c[x] = (c[x] || 0) + 1) <= q[x]); };
  const add = (g, i) => { const er = Math.abs(i / rel - 1); if (er < .003) out.push({ g, i, er }); };
  for (const a of u) for (const b of u) if (tem([a, b])) add([a, b], a / b);
  if (!out.some(o => o.er < 1e-9)) for (const a of u) for (const b of u) { if (b === a && q[a] < 2) continue;
    for (const c of u) { const alvo = a * c / (b * rel); let k = 0; while (k < u.length && u[k] < alvo) k++;
      for (const d of [u[k - 1], u[k]]) if (d && tem([a, b, c, d]) && a + b >= c + folga && c + d >= b + folga) add([a, b, c, d], a * c / (b * d)); } }
  const v = new Set();
  return out.sort((x, y) => Math.round((x.er - y.er) * 1e9) || x.g.length - y.g.length || Math.max(...x.g) / Math.min(...x.g) - Math.max(...y.g) / Math.min(...y.g))
    .filter(o => { const k = o.g.length === 2 ? o.g.join() : [o.g[0], o.g[2]].sort() + '|' + [o.g[1], o.g[3]].sort(); return v.has(k) ? 0 : v.add(k); }).slice(0, 6);
};
// ---- apoio
F.triangulo = (modo, x, y) => { let a, b, c, A; // a = cateto oposto ao ângulo A, b = adjacente, c = hipotenusa
  if (modo === 'ab') { a = x; b = y; c = Math.hypot(a, b); A = Math.atan2(a, b) / R; }
  if (modo === 'ac') { a = x; c = y; if (a >= c) return null; b = Math.sqrt(c * c - a * a); A = Math.asin(a / c) / R; }
  if (modo === 'aA') { a = x; A = y; b = a / tan(A); c = a / sen(A); }
  if (modo === 'bA') { b = x; A = y; a = b * tan(A); c = b / cos(A); }
  if (modo === 'cA') { c = x; A = y; a = c * sen(A); b = c * cos(A); }
  return A > 0 && A < 90 ? { a, b, c, A, B: 90 - A } : null; };
F.fracao = (mm, den = 64) => { const t = Math.round(mm / 25.4 * den); let i = Math.floor(t / den), n = t % den, d = den; while (n && n % 2 === 0) { n /= 2; d /= 2; } return { txt: (i || !n ? i : '') + (i && n ? ' ' : '') + (n ? n + '/' + d : '') + '"', mm: t / den * 25.4 }; };
// Lê "12,5", "1/2", "1 3/8" ou qualquer um com " no final (polegada vira mm)
F.milhar = s => /^\s*[1-9]\d{0,2}(\.\d{3})+(,\d*)?/.test(String(s ?? ''));
F.ler = s => { if (F.milhar(s)) return NaN; s = String(s ?? '').trim().replace(',', '.'); const pol = /("|”|pol)$/.test(s); s = s.replace(/("|”|pol)$/, '').trim();
  const m = s.match(/^(-)?(?:(\d+)[ \-]+)?(\d+)\/(\d+)$/); let v = m ? (m[1] ? -1 : 1) * ((+m[2] || 0) + m[3] / m[4]) : /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? +s : NaN; return pol ? v * 25.4 : v; };
F.peso = (forma, a, b, L, ro) => { const A = { redonda: PI * a * a / 4, tubo: PI * (a * a - b * b) / 4, quadrada: a * a, sextavada: a * a * Math.sqrt(3) / 2, chata: a * b }[forma]; return { A, kg: A * L * ro / 1e6 }; };
raiz.F = F; if (typeof module !== 'undefined') module.exports = F;
})(typeof window !== 'undefined' ? window : globalThis);
(function (raiz) { const F = raiz.F || module.exports, R = Math.PI / 180;
F.divisor = (z, k, discos) => { const v = Math.floor(k / z), r = k % z; if (!r) return { v, f: 0, op: [] }; const op = discos.filter(n => Number.isInteger(r * n / z)).map(n => [r * n / z, n]); return op.length ? { v, f: op[0][0], n: op[0][1], op } : { v, op }; };
// Diferencial: divide-se por z2 (próximo, divisível) e as engrenagens corrigem. rel = k*(z2-z)/z2
F.diferencial = (z, k, discos, eng) => { const l = []; for (let d = 1; d <= 12; d++) for (const z2 of [z + d, z - d]) { if (z2 < 2) continue; const m = F.divisor(z2, k, discos); if (m.f === undefined) continue; const rel = k * (z2 - z) / z2, g = F.grade(Math.abs(rel), eng, 0).find(o => o.er < 1e-9); if (g) l.push({ z2, m, rel, g: g.g }); } return l.slice(0, 3); };
F.engrenagem = (m, z, b, fat) => { const c = Math.cos(b * R), Dp = m * z / c, zv = z / c ** 3, l = [[135,8],[55,7],[35,6],[26,5],[21,4],[17,3],[14,2],[12,1]].find(x => Math.round(zv) >= x[0]); return { Dp, De: Dp + 2 * m, h: fat * m, Di: Dp + 2 * m - 2 * fat * m, zv, fresa: l ? l[1] : null, passo: b ? Math.PI * Dp / Math.tan(b * R) : null }; };
})(typeof window !== 'undefined' ? window : globalThis);
