// Teste de precisão da leitura do scanner com uma imagem simulada de medida conhecida.
import { traseiroExemplo } from '../src/core/samples.js';
import { lerPeca, lerDPI, detectarRegua, medirCalibracao, escalaDoPerfil } from '../src/core/scan.js';
import { bbox, dist, girarPts } from '../src/core/geom.js';

// gama: mistura a luz como o sensor (linear) e grava como o scanner (sRGB, com gama), igual a um scanner de verdade
export function renderizar(polys, Wmm, Hmm, dpi, { fundo = [18, 18, 18], cor = [150, 100, 60], ruido = 10, borrao = true, gama = false } = {}) {
  const k = dpi / 25.4, W = Math.round(Wmm * k), H = Math.round(Hmm * k);
  const cov = new Float32Array(W * H);
  const SUB = 4;
  for (const { pts, cor: c } of polys) {
    const P = pts.map(([x, y]) => [x * k, (Hmm - y) * k]); // mm (Y para cima) -> pixel (Y para baixo)
    const b = bbox([P]);
    for (let py = Math.max(0, Math.floor(b.y0)); py <= Math.min(H - 1, Math.ceil(b.y1)); py++) {
      for (let s = 0; s < SUB; s++) {
        const yy = py + (s + 0.5) / SUB;
        const xs = [];
        for (let i = 0; i < P.length; i++) {
          const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
          if ((y1 <= yy && y2 > yy) || (y2 <= yy && y1 > yy)) xs.push(x1 + ((yy - y1) / (y2 - y1)) * (x2 - x1));
        }
        xs.sort((a, b) => a - b);
        for (let j = 0; j + 1 < xs.length; j += 2) {
          const a = Math.max(0, xs[j]), e = Math.min(W, xs[j + 1]);
          for (let px = Math.floor(a); px < Math.ceil(e); px++) {
            const l = Math.max(a, px), r = Math.min(e, px + 1);
            if (r > l) cov[py * W + px] += (r - l) / SUB * (c ? 0 : 1);
          }
        }
      }
    }
  }
  const data = new Uint8ClampedArray(W * H * 4);
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5) * 2;
  for (let i = 0; i < W * H; i++) {
    const a = Math.min(1, cov[i]);
    for (let ch = 0; ch < 3; ch++) {
      if (gama) { const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const enc = (l) => 255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055); data[i * 4 + ch] = enc(lin(fundo[ch]) * (1 - a) + lin(cor[ch]) * a) + rnd() * ruido; }
      else data[i * 4 + ch] = fundo[ch] * (1 - a) + cor[ch] * a + rnd() * ruido;
    }
    data[i * 4 + 3] = 255;
  }
  return { width: W, height: H, data };
}

function distPontoPoligono(p, poly) {
  let m = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1e-12;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2));
    m = Math.min(m, Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy));
  }
  return m;
}

export function testarScanner(ok) {
  const tr = traseiroExemplo();
  for (const dpi of [300, 200]) {
    for (const fundo of [[18, 18, 18], [235, 235, 235]]) {
      const real = tr.contour.map(([x, y]) => [x + 110, y + 60]);
      const cartao = [[20, 100], [70, 100], [70, 150], [20, 150]]; // cartão de referência solto na imagem
      const img = renderizar([{ pts: real }, { pts: cartao }], 220, 170, dpi, { fundo, gama: true });
      const r = lerPeca(img, { mmPorPx: 25.4 / dpi });
      const errMax = Math.max(...r.contour.map((p) => distPontoPoligono(p, real)));
      const ida = Math.max(...real.map((p) => distPontoPoligono(p, r.contour)));
      ok(errMax < 0.15 && ida < 0.2, `scanner ${dpi} dpi, fundo ${fundo[0] < 100 ? 'preto' : 'branco'}: erro máximo ${errMax.toFixed(3)} mm / ${ida.toFixed(3)} mm, ${r.contour.length} vértices, ${r.pecas} objetos na imagem`);
    }
  }
  // espelhamento: peça assimétrica escaneada com a face de cima no vidro
  const L = [[0, 0], [60, 0], [60, 10], [10, 10], [10, 40], [0, 40]].map(([x, y]) => [x + 20, y + 20]);
  const img = renderizar([{ pts: L }], 100, 80, 300);
  const r = lerPeca(img, { mmPorPx: 25.4 / 300, espelhar: true });
  const b = bbox([r.contour]);
  const perna = r.contour.filter(([x, y]) => y > b.y0 + 30); // parte alta do L
  const xm = perna.reduce((s, p) => s + p[0], 0) / perna.length;
  ok(xm > (b.x0 + b.x1) / 2, `espelhamento: a perna alta do "L" passou para a direita (${xm.toFixed(1)} > ${((b.x0 + b.x1) / 2).toFixed(1)})`);
  // régua: traços de 1 mm (0,2 mm de largura), maiores a cada 5 e 10 mm, faixa prateada
  {
    const tracos = [{ pts: [[10, 95], [190, 95], [190, 110], [10, 110]], cor: null }];
    for (let k = 0; k <= 170; k++) { const h = k % 10 === 0 ? 6 : k % 5 === 0 ? 4.5 : 3; tracos.push({ pts: [[15 + k, 110 - h], [15.2 + k, 110 - h], [15.2 + k, 110], [15 + k, 110]] }); }
    const regua = renderizar([{ pts: [[10, 95], [190, 95], [190, 110], [10, 110]] }], 200, 130, 300, { fundo: [15, 15, 15], cor: [190, 190, 195], ruido: 6 });
    const tr2 = renderizar(tracos.slice(1), 200, 130, 300, { fundo: [255, 255, 255], cor: [0, 0, 0], ruido: 0 });
    for (let i = 0; i < regua.data.length; i += 4) if (tr2.data[i] < 128 && regua.data[i] > 100) { regua.data[i] = regua.data[i + 1] = regua.data[i + 2] = 40; }
    const rg = detectarRegua(regua);
    ok(rg && Math.abs(rg.dpi - 300) < 1.5, `régua detectada sozinha: ${rg ? rg.dpi.toFixed(2) : 'não achou'} dpi (real 300)`);
  }
  // calibração por eixo com cartão de banco (85,60 x 53,98 mm, cantos de 3,18 mm): scanner que estica X e encolhe Y
  {
    const cartao = []; const R = 3.18;
    for (const [cx, cy, a0] of [[85.6 - R, 53.98 - R, 0], [R, 53.98 - R, 90], [R, R, 180], [85.6 - R, R, 270]]) for (let k = 0; k <= 12; k++) { const a = ((a0 + k * 7.5) * Math.PI) / 180; cartao.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); }
    for (const [sx, sy, ang, emPe] of [[1.003, 0.997, 0, false], [0.998, 1.004, 2.5, true]]) {
      let c = emPe ? cartao.map(([x, y]) => [y, x]) : cartao;
      c = girarPts(c, ang).map(([x, y]) => [(x + 40) * sx, (y + 40) * sy]);
      const img = renderizar([{ pts: c }], 180, 170, 300, { fundo: [18, 18, 18], cor: [200, 200, 205], gama: true });
      const m = medirCalibracao(img);
      const ex = (25.4 / 300 / m.x / sx - 1) * 100, ey = (25.4 / 300 / m.y / sy - 1) * 100;
      ok(Math.abs(ex) < 0.03 && Math.abs(ey) < 0.03, `calibração com cartão ${emPe ? 'em pé' : 'deitado'}, torto ${ang}°: erro X ${ex.toFixed(3)}%, Y ${ey.toFixed(3)}% (scanner ${((sx - 1) * 100).toFixed(1)}% / ${((sy - 1) * 100).toFixed(1)}%)`);
      // peça lida com a calibração: medida volta ao real mesmo com o scanner torto nos eixos
      if (!emPe) {
        const quad = [[60, 30], [160, 30], [160, 130], [60, 130]];
        const im2 = renderizar([{ pts: quad.map(([x, y]) => [x * sx, y * sy]) }], 180, 170, 300, { fundo: [18, 18, 18], cor: [150, 100, 60], gama: true });
        const r = lerPeca(im2, { mmPorPx: escalaDoPerfil({ dpi: 300, x: m.x, y: m.y }, 300) });
        const b = bbox([r.contour]);
        ok(Math.abs(b.w - 100) < 0.06 && Math.abs(b.h - 100) < 0.06, `peça de 100 x 100 mm lida com a calibração: ${b.w.toFixed(3)} x ${b.h.toFixed(3)} mm (sem calibrar daria ${(100 * sx).toFixed(1)} x ${(100 * sy).toFixed(1)})`);
      }
    }
    let erro = '';
    try { medirCalibracao(renderizar([{ pts: [[40, 40], [140, 40], [140, 140], [40, 140]] }], 180, 170, 300, { gama: true })); } catch (e) { erro = e.message; }
    ok(/proporção/.test(erro), 'calibração recusa objeto que não tem a proporção do cartão');
  }
  // leitura de DPI de um PNG com pHYs (300 dpi = 11811 px/m)
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 9, 0x70, 0x48, 0x59, 0x73, 0, 0, 0x2e, 0x23, 0, 0, 0x2e, 0x23, 1, 0, 0, 0, 0]);
  const dpi = lerDPI(png.buffer);
  ok(dpi && Math.abs(dpi.x - 300) < 0.1, `DPI lido do PNG: ${dpi?.x.toFixed(1)}`);
}
