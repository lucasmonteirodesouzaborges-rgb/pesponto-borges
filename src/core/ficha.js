// Ficha do programa: folha A4 para imprimir e guardar junto do gabarito (como as fichas técnicas das fábricas).
import { bbox, transformPts } from './geom.js';
import { DEFAULT_SEAM } from './stitches.js';
import { placedWindow, placaDaMaquina } from './program.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n1 = (v) => (Number(v) || 0).toFixed(1).replace('.', ',');
const ARREMATE = { vaivem: 'vai e volta', condensado: 'pontos curtos', sobreposicao: 'sobreposição', nenhum: 'nenhum' };
const CORTE = { tajima: 'padrão DST (3 saltos)', parada: 'código de parada', nenhum: 'pelo painel' };

function painelHTML(proj, ajustes, alcance) {
  const vel = proj.machine?.velLenta || 1200;
  const lin = ajustes.filter((a) => a.lentos.length).flatMap((a) => a.lentos.map((t) => `<tr><td>${a.costura}</td><td>${esc(a.rotulo)}</td><td>${t.de} a ${t.ate}</td><td>${esc(t.motivo)}</td><td>${t.vel || vel}</td><td></td></tr>`)).join('');
  const lim = alcance ? `<div>Limite de área do painel (a partir da origem), no mínimo: esquerda ${alcance.esquerda} mm · direita ${alcance.direita} mm · frente ${alcance.frente} mm · fundo ${alcance.fundo} mm</div>` : '';
  if (!lin && !lim) return '';
  return `<div class="box" style="margin-top:6px"><b>Ajustes no painel</b> (o DST não leva velocidade: fazer no painel depois de carregar e salvar com o mesmo número)${lim}${lin ? `<table><tr><th>Costura</th><th>Peça</th><th>Pontos</th><th>Motivo</th><th>Velocidade</th><th>Feito</th></tr>${lin}</table>` : ''}</div>`;
}

export function fichaHTML(proj, programa, opc = {}, versao = '', ajustes = [], alcance = null) {
  const m = proj.machine || {};
  const byId = Object.fromEntries(proj.pieces.map((p) => [p.id, p]));
  const st = programa.stats || {};
  const pl = placaDaMaquina(m);
  // desenho da mesa com a ordem de costura
  const P = 6, fy = (y) => P + m.areaY - y;
  let svg = `<svg viewBox="0 0 ${m.areaX + 2 * P} ${m.areaY + 2 * P}" style="width:100%;border:1px solid #999">`;
  svg += `<rect x="${P}" y="${P}" width="${m.areaX}" height="${m.areaY}" fill="#fff" stroke="#000" stroke-width="0.4"/>`;
  if (pl.cadastrada) svg += `<rect x="${pl.x0 + P}" y="${fy(pl.y1)}" width="${pl.largura}" height="${pl.altura}" fill="none" stroke="#888" stroke-dasharray="2 1" stroke-width="0.3"/>`;
  const path = (pts, c) => 'M' + pts.map(([x, y]) => `${(x + P).toFixed(1)} ${fy(y).toFixed(1)}`).join('L') + (c ? 'Z' : '');
  for (const inst of proj.layout) {
    const pc = byId[inst.pieceId]; if (!pc) continue;
    placedWindow(pc, inst).forEach((j) => { svg += `<path d="${path(j, true)}" fill="#fef3c7" stroke="#92400e" stroke-width="0.3"/>`; });
    const b = bbox([transformPts(pc.contour, inst)]);
    svg += `<text x="${(b.x0 + b.x1) / 2 + P}" y="${fy(b.y1) - 1}" font-size="4" text-anchor="middle">${esc(inst.rotulo)}</text>`;
  }
  (programa.order || []).forEach((q, k) => {
    svg += `<path d="${path(q.stitches, false)}" fill="none" stroke="#1d4ed8" stroke-width="0.35"/>`;
    (ajustes[k]?.lentos || []).forEach((t) => { svg += `<path d="${path(q.stitches.slice(t.de - 1, t.ate), false)}" fill="none" stroke="${t.manual ? '#ea580c' : '#dc2626'}" stroke-width="1.4" stroke-linecap="round" opacity="0.8"/>`; });
    const [x, y] = q.stitches[0];
    svg += `<circle cx="${x + P}" cy="${fy(y)}" r="2.6" fill="#16a34a"/><text x="${x + P}" y="${fy(y) + 1.3}" font-size="3.4" fill="#fff" text-anchor="middle">${k + 1}</text>`;
  });
  svg += `<path d="M${m.origemX + P - 4} ${fy(m.origemY)}H${m.origemX + P + 4}M${m.origemX + P} ${fy(m.origemY) - 4}V${fy(m.origemY) + 4}" stroke="#dc2626" stroke-width="0.5"/></svg>`;

  const usadas = proj.pieces.filter((p) => proj.layout.some((l) => l.pieceId === p.id));
  const linhasPecas = usadas.map((p) => {
    const s = { ...DEFAULT_SEAM, ...p.seam };
    const b = bbox([p.contour]);
    const rot = proj.layout.filter((l) => l.pieceId === p.id).map((l) => l.rotulo).join(', ');
    return `<tr><td>${esc(p.nome)}</td><td>${esc(rot)}</td><td>${n1(b.w)} × ${n1(b.h)}</td><td>${s.modo === 'dxf' ? 'do desenho' : n1(s.distBorda)}</td><td>${n1(s.ponto)}${s.curvaTol ? ' (menor na curva)' : ''}</td><td>${s.linhas > 1 ? `${s.linhas} linhas a ${n1(s.espacamento)}` : '1 linha'}</td><td>${ARREMATE[s.arremate?.tipo] || '-'}${s.arremate?.tipo && s.arremate.tipo !== 'nenhum' ? ` ${s.arremate.pontos}×${n1(s.arremate.passo)}` : ''}</td><td>${(s.folgaJanela >= 0 ? '+' : '') + (s.folgaJanela || 0).toFixed(2).replace('.', ',')}</td></tr>`;
  }).join('');
  const avisos = (programa.avisos || []).map((a) => `<li>${esc(a)}</li>`).join('');
  const montagem = { 1: '1 placa (encaixe na pressão)', 2: '2 placas (base com rebaixo + tampa)', 3: '3 placas (base + encaixe + tampa)' }[opc.camadas || 1];
  const hoje = new Date().toLocaleDateString('pt-BR');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ficha ${esc(proj.numero)} - ${esc(proj.nome)}</title>
<style>@page{size:A4;margin:12mm}body{font:11px Arial,sans-serif;color:#111;margin:0}h1{font-size:18px;margin:0}table{border-collapse:collapse;width:100%;margin:6px 0}td,th{border:1px solid #999;padding:3px 4px;text-align:left}th{background:#eee}.cab{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #1e3a5f;padding-bottom:4px;margin-bottom:6px}.num{font-size:28px;font-weight:bold}.g{display:grid;grid-template-columns:1fr 1fr;gap:8px}.box{border:1px solid #999;padding:4px 6px}ul{margin:2px 0;padding-left:16px}.ass td{height:26px}@media screen{body{max-width:190mm;margin:10px auto}}</style></head><body>
<div class="cab"><div><h1>Ficha do programa de costura</h1><div>${esc(proj.nome)} · Borges Soluções Industriais · Pesponto Borges ${esc(versao)}</div></div><div style="text-align:right">Programa<div class="num">${esc(proj.numero)}</div>${hoje}</div></div>
${svg}
<div style="font-size:9px;color:#555">Amarelo = janela do gabarito · azul = costura · número verde = ordem e início de cada costura · cruz vermelha = origem da máquina · traço vermelho grosso = trecho para costurar devagar (sugerido) · laranja grosso = velocidade definida no editor</div>
<table><tr><th>Peça</th><th>Posições</th><th>Tamanho (mm)</th><th>Dist. borda</th><th>Ponto (mm)</th><th>Linhas</th><th>Arremate</th><th>Folga janela</th></tr>${linhasPecas}</table>
<div class="g"><div class="box"><b>Programa</b><ul><li>Arquivo: dh_pat/${esc(proj.numero)}.DST</li><li>${st.pecas || 0} peça(s), ${st.costuras || 0} costura(s), ${st.pontos || 0} pontos, ${st.cortes || 0} cortes de linha</li><li>Maior ponto ${n1(st.maiorPonto)} mm · menor ${n1(st.menorPonto)} mm</li><li>Tempo estimado por ciclo: ${Math.round(st.segundos || 0)} s</li></ul></div>
<div class="box"><b>Máquina e gabarito</b><ul><li>${esc(m.nome)} · área ${m.areaX} × ${m.areaY} mm${m.calibrada ? ' · calibrada' : ' · <b>NÃO calibrada</b>'}</li><li>Corte de linha: ${CORTE[m.corte] || m.corte}</li><li>Gabarito: ${montagem}, ${esc(opc.material || 'acrilico')}, ${esc(opc.corte || 'router')}${pl.cadastrada ? `, placa ${pl.largura} × ${pl.altura} mm, chapa ${n1(pl.espessura)} mm` : ' (placa NÃO cadastrada)'}</li></ul></div></div>
${painelHTML(proj, ajustes, alcance)}
${avisos ? `<div class="box" style="margin-top:6px;border-color:#dc2626"><b>Avisos na hora de gerar</b><ul>${avisos}</ul></div>` : ''}
<table class="ass" style="margin-top:8px"><tr><th style="width:40%">Conferência antes de liberar</th><th>Quem</th><th>Data</th><th>OK</th></tr>
<tr><td>Rodou sem linha, em velocidade mínima, sem bater</td><td></td><td></td><td></td></tr>
<tr><td>Costurou retalho: medida e distância da borda conferidas</td><td></td><td></td><td></td></tr>
<tr><td>Gabarito marcado com o número ${esc(proj.numero)}</td><td></td><td></td><td></td></tr></table>
</body></html>`;
}
