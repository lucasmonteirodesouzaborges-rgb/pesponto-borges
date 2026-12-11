import React, { useMemo } from 'react';
import { writeDST } from '../core/dst.js';
import { transformPts, bbox } from '../core/geom.js';
import { placedWindow } from '../core/program.js';
import { seamPaths } from '../core/stitches.js';
import { baixar } from '../store.js';
import { gerarGabarito, DEFAULT_OPC } from '../core/gabarito.js';
import { Sel, Num } from './Campo.jsx';

const nomeSeguro = (s) => (s || 'programa').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 _.-]/g, '').trim().replace(/\s+/g, '_') || 'programa';

export default function Exportar({ proj, setProj, programa }) {
  const m = proj.machine;
  const [opc, setOpc] = React.useState({ ...DEFAULT_OPC, ...(proj.gabarito || {}) });
  const setO = (ch) => { const n = { ...opc, ...ch }; setOpc(n); setProj({ ...proj, gabarito: n }); };
  const gab = React.useMemo(() => { try { return { ...gerarGabarito(proj, opc), erro: null }; } catch (e) { return { erro: e.message, avisos: [] }; } }, [proj, opc]);
  const byId = Object.fromEntries(proj.pieces.map((p) => [p.id, p]));
  const pronto = programa.stats?.pecas > 0 && !Object.keys(programa.probs || {}).length;

  const geom = useMemo(() => proj.layout.filter((l) => byId[l.pieceId]).map((inst) => {
    const pc = byId[inst.pieceId];
    return { inst, janela: placedWindow(pc, inst), costuras: seamPaths(pc).map((q) => ({ pts: transformPts(q.pts, inst), closed: q.closed })), contorno: transformPts(pc.contour, inst) };
  }), [proj]);

  const baixarDST = () => {
    const nome = String(proj.numero || '101').replace(/\D/g, '').slice(0, 8) || '101';
    const r = writeDST(programa.cmds, { nome: nome, corte: m.corte, inverterX: m.inverterX, inverterY: m.inverterY, escalaX: m.escalaX, escalaY: m.escalaY });
    baixar(`${nome}.DST`, r.bytes);
  };

  const baixarDXF = () => { if (gab.dxf) baixar(`${nomeSeguro(proj.nome)}_gabarito_${opc.corte}.dxf`, gab.dxf, 'application/dxf'); };

  // folha 1:1 para imprimir em tamanho real e conferir peça/gabarito
  const baixarFolha = () => {
    const P = 10, W = m.areaX + 2 * P, H = m.areaY + 2 * P + 12;
    const fy = (y) => P + m.areaY - y;
    const path = (pts, c) => 'M' + pts.map(([x, y]) => `${(x + P).toFixed(2)} ${fy(y).toFixed(2)}`).join('L') + (c ? 'Z' : '');
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}" font-family="Arial">`;
    s += `<rect x="${P}" y="${P}" width="${m.areaX}" height="${m.areaY}" fill="none" stroke="#000" stroke-width="0.3"/>`;
    for (const g of geom) {
      g.janela.forEach((p) => { s += `<path d="${path(p, true)}" fill="none" stroke="#b45309" stroke-width="0.25"/>`; });
      g.costuras.forEach((c) => { s += `<path d="${path(c.pts, c.closed)}" fill="none" stroke="#1d4ed8" stroke-width="0.25" stroke-dasharray="1 0.8"/>`; });
      const b = bbox([g.contorno]);
      s += `<text x="${(b.x0 + b.x1) / 2 + P}" y="${fy((b.y0 + b.y1) / 2) + 1.5}" font-size="4" text-anchor="middle">${g.inst.rotulo}</text>`;
    }
    s += `<path d="M${m.origemX + P - 5} ${fy(m.origemY)}H${m.origemX + P + 5}M${m.origemX + P} ${fy(m.origemY) - 5}V${fy(m.origemY) + 5}" stroke="#dc2626" stroke-width="0.3"/>`;
    s += `<path d="M${P} ${H - 6}h100" stroke="#000" stroke-width="0.5"/><text x="${P}" y="${H - 1.5}" font-size="3">Régua de conferência: esta linha tem 100 mm. Imprima em 100% (tamanho real). ${proj.nome} - programa ${proj.numero}</text>`;
    s += '</svg>';
    baixar(`${nomeSeguro(proj.nome)}_folha_1x1.svg`, s, 'image/svg+xml');
  };

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="card space-y-3">
        <div className="font-semibold">Programa para a máquina</div>
        <label className="campo block text-sm"><span className="font-semibold">Número do programa</span>
          <input inputMode="numeric" value={proj.numero} onChange={(e) => setProj({ ...proj, numero: e.target.value.replace(/\D/g, '').slice(0, 8) })} />
          <span className="text-xs text-slate-500">Vira o nome do arquivo (ex.: 101.DST). Use uma faixa por cliente para não gravar por cima de outro programa no painel.</span></label>
        <ul className="text-sm text-slate-700">
          <li>{programa.stats?.pecas || 0} peça(s), {programa.stats?.costuras || 0} costura(s), {programa.stats?.pontos || 0} pontos, {programa.stats?.cortes || 0} cortes</li>
          <li>Maior ponto: {(programa.stats?.maiorPonto || 0).toFixed(2)} mm · menor ponto: {(programa.stats?.menorPonto || 0).toFixed(2)} mm</li>
          <li>Tempo estimado por ciclo: {Math.round(programa.stats?.segundos || 0)} s</li>
          <li>Corte de linha gravado como: <b>{{ tajima: 'padrão DST (3 saltos)', parada: 'código de parada', nenhum: 'não gravado' }[m.corte]}</b> (ajuste em Máquina)</li>
        </ul>
        {!m.calibrada && <div className="rounded-md bg-amber-100 p-2 text-sm text-amber-900">⚠ A máquina "{m.nome}" ainda não foi calibrada. O programa pode sair espelhado, sem corte de linha ou deslocado. Faça o assistente na aba Máquina antes de costurar de verdade.</div>}
        {programa.avisos?.length > 0 && <ul className="rounded-md bg-red-50 p-2 text-sm text-red-800">{programa.avisos.map((a, i) => <li key={i}>⚠ {a}</li>)}</ul>}
        <button className="btn-p w-full" disabled={!pronto} onClick={baixarDST} style={{ opacity: pronto ? 1 : 0.5 }}>Baixar programa {proj.numero}.DST</button>
        {!pronto && <div className="text-sm text-red-700">Resolva os avisos (peças fora da área ou encostadas) antes de exportar.</div>}
      </div>
      <div className="card space-y-3">
        <div className="font-semibold">Gabarito para corte</div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Sel rotulo="Material" valor={opc.material} onChange={(v) => setO({ material: v })} opcoes={[['acrilico', 'Acrílico'], ['policarbonato', 'Policarbonato']]} desc="Policarbonato: só router." />
          <Sel rotulo="Onde vai cortar" valor={opc.corte} onChange={(v) => setO({ corte: v })} opcoes={[['router', 'Router (fresa)'], ['laser', 'Laser']]} />
          <Sel rotulo="Montagem" valor={String(opc.camadas)} onChange={(v) => setO({ camadas: +v })} opcoes={[['1', '1 placa: só a janela da peça (encaixe na pressão)'], ['3', '3 placas: base + encaixe + tampa'], ['2', '2 placas: base com rebaixo + tampa (router)']]} desc={opc.camadas === 1 ? 'A peça entra justa na janela e fica presa pela pressão. Espessura da placa: igual ou um pouco menor que a do couro.' : 'O rebaixo é fresado na profundidade do couro.'} />
          {opc.corte === 'router' && <Num rotulo="Diâmetro da fresa" unid="mm" valor={opc.fresa} onChange={(v) => setO({ fresa: v })} step={0.5} desc="Os cantos internos saem com o raio da fresa." />}
          {opc.camadas !== 1 && <Num rotulo="Rasgo da agulha (base)" unid="mm" valor={opc.rasgoAgulha} onChange={(v) => setO({ rasgoAgulha: v })} step={0.5} desc="Largura do rasgo por onde a agulha atravessa a base." />}
          {opc.camadas !== 1 && <Num rotulo="Folga do calcador (tampa)" unid="mm" valor={opc.folgaCalcador} onChange={(v) => setO({ folgaCalcador: v })} step={0.1} desc="Sobra de cada lado do calcador no rasgo da tampa." />}
        </div>
        {gab.erro ? <div className="rounded-md bg-red-50 p-2 text-sm text-red-800">{gab.erro}</div> : (
          <div className="text-sm text-slate-700">Placas: {gab.resumo?.placas.join(', ')} · {gab.resumo?.largura} × {gab.resumo?.altura} mm{opc.camadas !== 1 ? ` · rasgo da tampa ${gab.resumo?.rasgoTampa.toFixed(1)} mm` : ''} · {gab.resumo?.janelas} janela(s) · {gab.resumo?.furos} furo(s)</div>
        )}
        {gab.avisos?.length > 0 && <ul className="space-y-1 rounded-md bg-amber-50 p-2 text-sm text-amber-900">{gab.avisos.map((a, i) => <li key={i}>⚠ {a}</li>)}</ul>}
        <button className="btn-p w-full" onClick={baixarDXF} disabled={!gab.dxf} style={{ opacity: gab.dxf ? 1 : 0.5 }}>Baixar DXF do gabarito</button>
        <p className="text-xs text-slate-500">Camadas do arquivo: CORTE (cortar atravessando), REBAIXO (fresar na profundidade do couro), GRAVAR (textos e cruz da origem, só marcar) e REFERENCIA (não cortar). As placas vêm lado a lado. Laser: ajuste a compensação do feixe (kerf) no programa do laser.</p>
        <button className="btn w-full" onClick={baixarFolha} disabled={!geom.length}>Baixar folha 1:1 para imprimir</button>
        <p className="text-xs text-slate-500">Imprima em tamanho real e meça a régua de 100 mm. Coloque a peça e o gabarito cortado em cima para conferir antes da máquina.</p>
      </div>
      <div className="card lg:col-span-2">
        <div className="mb-1 font-semibold">Antes de costurar (sempre)</div>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
          <li>Copie o .DST para o pendrive (painel Dahao: dentro da pasta <b>dh_pat</b>, se não aparecer na raiz) e carregue no painel; aceite a conversão para NSP.</li>
          <li>Se o painel acusar "fora da área" (E-015 ou M-016), confira os limites de costura nos parâmetros 460 e 461 do painel.</li>
          <li>Confira no painel se o desenho e as medidas batem com a tela daqui.</li>
          <li>Monte o gabarito e leve a agulha até a cruz da origem pelo painel. Se não coincidir, corrija a origem no painel.</li>
          <li>Rode sem linha, em velocidade mínima, com as mãos longe do gabarito.</li>
          <li>Costure um retalho e meça antes de liberar a produção.</li>
        </ol>
      </div>
    </div>
  );
}
