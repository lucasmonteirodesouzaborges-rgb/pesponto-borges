// Texto só com letras simples: programas de laser/router antigos não aceitam acento (ç, ã) no DXF R12
export const textoSimples = (t) => String(t ?? '').replace(/º/g, 'o').replace(/ª/g, 'a').replace(/[–—]/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?');
// Gera DXF (R12, aceito por AutoCAD, CorelDRAW, LightBurn, RDWorks, Aspire, VCarve) em mm.
export function writeDXF(layers) {
  // layers: { NOME: [{ pts, closed }] , ... }, textos: [{ layer, x, y, h, txt }]
  const L = [];
  const p = (c, v) => L.push(String(c), String(v));
  p(0, 'SECTION'); p(2, 'HEADER'); p(9, '$ACADVER'); p(1, 'AC1009'); p(9, '$INSUNITS'); p(70, 4); p(0, 'ENDSEC');
  p(0, 'SECTION'); p(2, 'TABLES'); p(0, 'TABLE'); p(2, 'LAYER'); p(70, Object.keys(layers.linhas).length);
  const cores = [1, 3, 5, 2, 6, 4, 7];
  Object.keys(layers.linhas).forEach((n, i) => { p(0, 'LAYER'); p(2, textoSimples(n)); p(70, 0); p(62, cores[i % cores.length]); p(6, 'CONTINUOUS'); });
  p(0, 'ENDTAB'); p(0, 'ENDSEC');
  p(0, 'SECTION'); p(2, 'ENTITIES');
  for (const [layer, items] of Object.entries(layers.linhas)) {
    for (const it of items) {
      if (!it.pts?.length) continue;
      p(0, 'POLYLINE'); p(8, textoSimples(layer)); p(66, 1); p(10, 0); p(20, 0); p(30, 0); p(70, it.closed ? 1 : 0);
      for (const [x, y] of it.pts) { p(0, 'VERTEX'); p(8, textoSimples(layer)); p(10, x.toFixed(4)); p(20, y.toFixed(4)); p(30, 0); }
      p(0, 'SEQEND'); p(8, textoSimples(layer));
    }
  }
  for (const t of layers.textos || []) {
    p(0, 'TEXT'); p(8, textoSimples(t.layer)); p(10, t.x.toFixed(3)); p(20, t.y.toFixed(3)); p(30, 0); p(40, t.h); p(1, textoSimples(t.txt));
  }
  p(0, 'ENDSEC'); p(0, 'EOF');
  return L.join('\r\n') + '\r\n';
}
