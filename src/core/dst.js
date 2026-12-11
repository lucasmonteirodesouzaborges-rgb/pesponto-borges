// Gravador de arquivo DST (Tajima). Unidade 0,1 mm. Passo máximo 121 unidades (12,1 mm).
// Referência: pyembroidery (MIT) - DstWriter.py. Aqui Y positivo = para cima (convenção nativa do DST).

const bit = (b) => 1 << b;

function encode(dx, dy, kind) {
  let x = dx, y = dy, b0 = 0, b1 = 0, b2 = 0;
  if (kind === 'jump') b2 |= bit(7);
  if (kind === 'stitch' || kind === 'jump') {
    b2 |= bit(0) | bit(1);
    if (x > 40) { b2 |= bit(2); x -= 81; } if (x < -40) { b2 |= bit(3); x += 81; }
    if (x > 13) { b1 |= bit(2); x -= 27; } if (x < -13) { b1 |= bit(3); x += 27; }
    if (x > 4) { b0 |= bit(2); x -= 9; } if (x < -4) { b0 |= bit(3); x += 9; }
    if (x > 1) { b1 |= bit(0); x -= 3; } if (x < -1) { b1 |= bit(1); x += 3; }
    if (x > 0) { b0 |= bit(0); x -= 1; } if (x < 0) { b0 |= bit(1); x += 1; }
    if (y > 40) { b2 |= bit(5); y -= 81; } if (y < -40) { b2 |= bit(4); y += 81; }
    if (y > 13) { b1 |= bit(5); y -= 27; } if (y < -13) { b1 |= bit(4); y += 27; }
    if (y > 4) { b0 |= bit(5); y -= 9; } if (y < -4) { b0 |= bit(4); y += 9; }
    if (y > 1) { b1 |= bit(7); y -= 3; } if (y < -1) { b1 |= bit(6); y += 3; }
    if (y > 0) { b0 |= bit(7); y -= 1; } if (y < 0) { b0 |= bit(6); y += 1; }
    if (x !== 0 || y !== 0) throw new Error('Passo maior que 12,1 mm no DST');
  } else if (kind === 'stop') b2 = 0b11000011;
  else if (kind === 'end') b2 = 0b11110011;
  return [b0, b1, b2];
}

// cmds: [{t:'stitch'|'jump'|'trim'|'stop'|'end', x, y}] em mm, relativos à origem, Y para cima
// opts.corte: 'tajima' (3 saltos de valor zero, padrão do formato), 'parada' (código de parada), 'nenhum'
export function writeDST(cmds, { nome = 'PESPONTO', corte = 'tajima', inverterX = false, inverterY = false, escalaX = 1, escalaY = 1 } = {}) {
  const sx = (inverterX ? -1 : 1) * (escalaX || 1), sy = (inverterY ? -1 : 1) * (escalaY || 1);
  const recs = [];
  let cx = 0, cy = 0, nSt = 0, nStop = 0;
  let minX = 0, maxX = 0, minY = 0, maxY = 0;
  for (const c of cmds) {
    if (c.t === 'trim') {
      if (corte === 'tajima') { recs.push(encode(2, 2, 'jump'), encode(-4, -4, 'jump'), encode(2, 2, 'jump')); }
      else if (corte === 'parada') { recs.push(encode(0, 0, 'stop')); nStop++; }
      continue;
    }
    if (c.t === 'stop') { recs.push(encode(0, 0, 'stop')); nStop++; continue; }
    if (c.t === 'end') continue;
    const tx = Math.round(c.x * 10 * sx), ty = Math.round(c.y * 10 * sy);
    let dx = tx - cx, dy = ty - cy;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 120));
    for (let k = 1; k <= n; k++) {
      const nx = Math.round((dx * k) / n) - Math.round((dx * (k - 1)) / n);
      const ny = Math.round((dy * k) / n) - Math.round((dy * (k - 1)) / n);
      recs.push(encode(nx, ny, c.t === 'jump' ? 'jump' : 'stitch'));
    }
    cx = tx; cy = ty;
    if (c.t === 'stitch') nSt++;
    minX = Math.min(minX, cx); maxX = Math.max(maxX, cx); minY = Math.min(minY, cy); maxY = Math.max(maxY, cy);
  }
  recs.push(encode(0, 0, 'end'));
  const pad = (v, w) => String(v).padStart(w, ' ');
  const sign = (v) => (v >= 0 ? '+' : '-') + pad(Math.abs(v), 5);
  const label = (nome || 'PESPONTO').slice(0, 16).padEnd(16, ' ');
  let h = `LA:${label}\r` + `ST:${pad(recs.length, 7)}\r` + `CO:${pad(nStop, 3)}\r` +
    `+X:${pad(Math.abs(maxX), 5)}\r-X:${pad(Math.abs(minX), 5)}\r+Y:${pad(Math.abs(maxY), 5)}\r-Y:${pad(Math.abs(minY), 5)}\r` +
    `AX:${sign(cx)}\rAY:${sign(cy)}\rMX:+${pad(0, 5)}\rMY:+${pad(0, 5)}\rPD:******\r`;
  const head = new Uint8Array(512).fill(0x20);
  for (let i = 0; i < h.length; i++) head[i] = h.charCodeAt(i) & 0x7f;
  head[h.length] = 0x1a;
  const body = new Uint8Array(recs.length * 3);
  recs.forEach((r, i) => body.set(r, i * 3));
  const out = new Uint8Array(512 + body.length);
  out.set(head, 0); out.set(body, 512);
  return { bytes: out, pontos: nSt, registros: recs.length };
}
