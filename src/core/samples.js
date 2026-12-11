// Peças de exemplo e arquivos de teste da máquina
import { bbox } from './geom.js';

let seq = 0;
export const uid = (p = 'id') => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

// centraliza o contorno no (0,0)
export function centerPiece(contour, extra = []) {
  const b = bbox([contour]);
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const mv = (p) => p.map(([x, y]) => [x - cx, y - cy]);
  return { contour: mv(contour), extra: extra.map((q) => ({ ...q, pts: mv(q.pts) })) };
}

// Traseiro de sandália aberto (exemplo, 150 x 38 mm) - forma de faixa curva com pontas arredondadas
export function traseiroExemplo() {
  // faixa em arco: raio externo 170, interno 135, pontas em meia-lua
  const R1 = 170, R2 = 135, Rm = (R1 + R2) / 2, r = (R1 - R2) / 2, a0 = -0.45, a1 = 0.45, n = 40;
  const P = (R, a) => [R * Math.sin(a), R * Math.cos(a)];
  const cap = (a, sgn) => {
    const [cx, cy] = P(Rm, a), u = [Math.sin(a), Math.cos(a)], t = [Math.cos(a), -Math.sin(a)];
    const out = [];
    for (let k = 1; k < 12; k++) {
      const f = (Math.PI * k) / 12, cu = Math.cos(f) * sgn, st = Math.sin(f) * sgn;
      out.push([cx + r * (u[0] * cu + t[0] * st), cy + r * (u[1] * cu + t[1] * st)]);
    }
    return out;
  };
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(P(R1, a0 + ((a1 - a0) * i) / n));
  pts.push(...cap(a1, 1));
  for (let i = n; i >= 0; i--) pts.push(P(R2, a0 + ((a1 - a0) * i) / n));
  pts.push(...cap(a0, -1));
  const c = centerPiece(pts);
  return {
    id: uid('p'), nome: 'Traseiro (exemplo)', contour: c.contour, dxfSeams: [],
    seam: { trechos: [{ de: 0.02, ate: 0.42 }, { de: 0.52, ate: 0.92 }], arremate: { tipo: 'vaivem', pontos: 3, passo: 1.5 } },
  };
}

export function retanguloExemplo(w = 100, h = 40) {
  return {
    id: uid('p'), nome: `Retângulo ${w}×${h} (teste)`,
    contour: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], dxfSeams: [], seam: {},
  };
}

// Arquivos de teste da máquina: corte (3 jeitos) e sentido dos eixos
export function testPrograms() {
  const line = (y0) => [...Array.from({ length: 16 }, (_, i) => ({ t: 'stitch', x: (i + 1) * 3, y: y0 })), { t: 'stitch', x: 50, y: y0 }];
  const two = (corte) => [
    ...line(0), ...(corte ? [{ t: corte }] : []), { t: 'jump', x: 0, y: 20 }, ...line(20), { t: 'trim' }, { t: 'end' },
  ];
  // "L": 60 mm para a direita (+X) e 30 mm para o fundo (+Y). Mostra para onde cada eixo anda.
  const L = [];
  for (let x = 3; x <= 60; x += 3) L.push({ t: 'stitch', x, y: 0 });
  L.push({ t: 'trim' }, { t: 'jump', x: 0, y: 3 });
  for (let y = 3; y <= 30; y += 3) L.push({ t: 'stitch', x: 0, y });
  L.push({ t: 'trim' }, { t: 'end' });
  return [
    { nome: 'T1CORTE', desc: 'Corte gravado como 3 saltos (padrão DST)', cmds: two('trim'), corte: 'tajima' },
    { nome: 'T2SALTO', desc: 'Sem corte, só salto', cmds: two(null), corte: 'nenhum' },
    { nome: 'T3PARADA', desc: 'Corte gravado como parada', cmds: two('trim'), corte: 'parada' },
    { nome: 'T4EIXOS', desc: 'Forma de "L": 60 mm para +X e 30 mm para +Y', cmds: L, corte: 'tajima' },
  ];
}
