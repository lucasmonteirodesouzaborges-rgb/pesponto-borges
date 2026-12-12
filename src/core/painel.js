// Ajustes que ficam para o PAINEL (o DST não leva velocidade nem altura do calcador):
// trechos para costurar mais devagar e o alcance que o limite de área do painel precisa aceitar.

const ang = (a, b, c) => {
  const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
  const nu = Math.hypot(...u), nv = Math.hypot(...v);
  if (nu < 1e-6 || nv < 1e-6) return 0;
  return (Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (nu * nv)))) * 180) / Math.PI;
};
const raio = (a, b, c) => {
  const A = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  if (A < 1e-9) return Infinity;
  return (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) * Math.hypot(c[0] - a[0], c[1] - a[1])) / (4 * A);
};

// Trechos de uma costura (lista de descidas da agulha) que pedem velocidade menor.
// Devolve [{de, ate, motivo}] com índices começando em 0. Volta de 180° (arremate) não conta.
export function trechosLentos(st, { canto = 35, raioMax = 8, folga = 2 } = {}) {
  const marcas = [];
  for (let i = 1; i < st.length - 1; i++) {
    const g = ang(st[i - 1], st[i], st[i + 1]);
    if (g > 150) continue; // vai e volta do arremate
    if (g >= canto) marcas.push({ de: i - folga, ate: i + folga, motivo: 'canto' });
    else if (raio(st[i - 1], st[i], st[i + 1]) < raioMax) marcas.push({ de: i - 1, ate: i + 1, motivo: 'curva fechada' });
  }
  const out = [];
  for (const m of marcas) {
    const de = Math.max(0, m.de), ate = Math.min(st.length - 1, m.ate);
    const u = out[out.length - 1];
    if (u && de <= u.ate + 2) { u.ate = Math.max(u.ate, ate); if (u.motivo !== m.motivo) u.motivo = 'canto e curva'; }
    else out.push({ de, ate, motivo: m.motivo });
  }
  return out.filter((t) => t.ate - t.de >= 2);
}

// Lista de ajustes por costura, na ordem em que a máquina costura. Pontos numerados a partir de 1
// (1 = primeira descida da agulha daquela costura, depois do salto).
// Velocidade definida no editor de pontos (q.vel) vale mais que a sugestão automática no mesmo trecho.
export function velocidadesManuais(vel) {
  const out = [];
  (vel || []).forEach((v, i) => {
    const u = out[out.length - 1];
    if (v && u && u.vel === v && u.ate === i - 1) u.ate = i;
    else if (v) out.push({ de: i, ate: i, vel: v });
  });
  return out;
}
export function ajustesPainel(programa, machine = {}) {
  const opt = { canto: machine.cantoLento ?? 35, raioMax: machine.raioLento ?? 8 };
  const vLenta = machine.velLenta || 1200;
  return (programa.order || []).map((q, k) => {
    const man = velocidadesManuais(q.vel).map((t) => ({ de: t.de + 1, ate: t.ate + 1, motivo: 'definido no editor', vel: t.vel, manual: true }));
    const auto = machine.lentoAuto === false ? [] : trechosLentos(q.stitches, opt).map((t) => ({ de: t.de + 1, ate: t.ate + 1, motivo: t.motivo, vel: vLenta }))
      .filter((t) => !man.some((u) => t.de <= u.ate && t.ate >= u.de));
    return { costura: k + 1, rotulo: q.inst?.rotulo || '', pontos: q.stitches.length, lentos: [...man, ...auto].sort((a, b) => a.de - b.de) };
  });
}

// Quanto o programa anda a partir da origem, para cada lado (mm, arredondado para cima).
// O painel tem um limite de área (esquerda, direita, frente, fundo, a partir da origem): se for menor, dá E-015.
export function alcanceDaOrigem(cmds) {
  let e = 0, d = 0, f = 0, t = 0;
  for (const c of cmds || []) {
    if (c.t !== 'stitch' && c.t !== 'jump') continue;
    e = Math.max(e, -c.x); d = Math.max(d, c.x); f = Math.max(f, -c.y); t = Math.max(t, c.y);
  }
  const up = (v) => Math.ceil(v - 1e-9);
  return { esquerda: up(e), direita: up(d), frente: up(f), fundo: up(t) };
}
