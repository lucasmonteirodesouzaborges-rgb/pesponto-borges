import React, { useMemo } from 'react';
import { writeDST } from '../core/dst.js';
import { transformPts, bbox } from '../core/geom.js';
import { placedWindow } from '../core/program.js';
import { seamPaths } from '../core/stitches.js';
import { baixar, numerosUsados, registrarNumero, proximoNumero, salvarMaquina } from '../store.js';
import { gerarGabarito, gerarProva, DEFAULT_OPC } from '../core/gabarito.js';
import { DEFAULT_SEAM } from '../core/stitches.js';
import { criarZip } from '../core/zip.js';
import { fichaHTML } from '../core/ficha.js';
import { ajustesPainel, alcanceDaOrigem } from '../core/painel.js';
import { VERSAO_APP } from '../store.js';
import { Sel, Num, Check } from './Campo.jsx';

const nomeSeguro = (s) => (s || 'programa').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 _.-]/g, '').trim().replace(/\s+/g, '_') || 'programa';

export default function Exportar({ proj, setProj, programa }) {
  const m = proj.machine;
  const [opc, setOpc] = React.useState({ ...DEFAULT_OPC, ...(proj.gabarito || {}) });
  const setO = (ch) => { const n = { ...opc, ...ch }; setOpc(n); setProj({ ...proj, gabarito: n }); };
  const gab = React.useMemo(() => { try { return { ...gerarGabarito(proj, opc), erro: null }; } catch (e) { return { erro: e.message, avisos: [] }; } }, [proj, opc]);
  const byId = Object.fromEntries(proj.pieces.map((p) => [p.id, p]));
  const ajustes = useMemo(() => ajustesPainel(programa, m), [programa, m]);
  const alcance = useMemo(() => alcanceDaOrigem(programa.cmds), [programa]);
  const nLentos = ajustes.reduce((s, a) => s + a.lentos.length, 0);
  const setM = (ch) => { const nm = { ...m, ...ch }; salvarMaquina(nm); setProj({ ...proj, machine: nm }); }; // vale para a máquina, não só para o projeto
  const pronto = programa.stats?.pecas > 0 && !Object.keys(programa.probs || {}).length;

  const geom = useMemo(() => proj.layout.filter((l) => byId[l.pieceId]).map((inst) => {
    const pc = byId[inst.pieceId];
    return { inst, janela: placedWindow(pc, inst), costuras: seamPaths(pc).map((q) => ({ pts: transformPts(q.pts, inst), closed: q.closed })), contorno: transformPts(pc.contour, inst) };
  }), [proj]);

  const num = String(proj.numero || '').replace(/\D/g, '').slice(0, 8) || '101';
  const usado = numerosUsados()[num];
  const conflito = usado && usado.nome && usado.nome !== (proj.nome || '') ? usado : null;
  const dst = () => writeDST(programa.cmds, { nome: num, corte: m.corte, inverterX: m.inverterX, inverterY: m.inverterY, escalaX: m.escalaX, escalaY: m.escalaY }).bytes;
  const baixarDST = () => { baixar(`${num}.DST`, dst()); registrarNumero(num, proj.nome); };
  const nomeDxf = `${num}_${nomeSeguro(proj.nome)}_gabarito_${opc.corte}.dxf`;
  const baixarDXF = () => { if (gab.dxf) baixar(nomeDxf, gab.dxf, 'application/dxf'); };

  // ---- ajuste do encaixe (janela apertada ou folgada) ----
  const pecasMesa = proj.pieces.filter((p) => proj.layout.some((l) => l.pieceId === p.id));
  const [pecaProva, setPecaProva] = React.useState(pecasMesa[0]?.id || proj.pieces[0]?.id || '');
  const [passoProva, setPassoProva] = React.useState(0.1);
  const [erroProva, setErroProva] = React.useState('');
  const folgaDe = (p) => ({ ...DEFAULT_SEAM, ...p.seam }.folgaJanela || 0);
  const folgas = [...new Set(pecasMesa.map((p) => folgaDe(p).toFixed(2)))];
  const fmt = (v) => (v > 0 ? '+' : '') + Number(v).toFixed(2).replace('.', ',');
  const mudarFolga = (d, abs = null) => setProj({ ...proj, pieces: proj.pieces.map((p) => (pecasMesa.includes(p) || p.id === pecaProva
    ? { ...p, seam: { ...p.seam, folgaJanela: Math.round(((abs ?? folgaDe(p)) + d) * 100) / 100 } } : p)) });
  const baixarProva = () => {
    try {
      const pv = gerarProva(proj, pecaProva, opc, passoProva);
      const pc = proj.pieces.find((p) => p.id === pecaProva);
      baixar(`PROVA_${nomeSeguro(pc?.nome)}_${opc.corte}.dxf`, pv.dxf, 'application/dxf');
    } catch (e) { setErroProva(e.message); }
  };
  const folgaProva = folgaDe(proj.pieces.find((p) => p.id === pecaProva) || {});

  // ---- pacote: tudo de uma vez, já na pasta dh_pat ----
  const baixarPacote = () => {
    const arqs = [{ nome: `dh_pat/${num}.DST`, dados: dst() }];
    if (gab.dxf) arqs.push({ nome: nomeDxf, dados: gab.dxf });
    try { if (pecaProva) arqs.push({ nome: `PROVA_${num}_${opc.corte}.dxf`, dados: gerarProva(proj, pecaProva, opc, passoProva).dxf }); } catch { /* sem peça */ }
    arqs.push({ nome: `${num}_ficha.html`, dados: fichaHTML(proj, programa, opc, VERSAO_APP, ajustes, alcance) });
    arqs.push({ nome: 'LEIA-ME.txt', dados: `Programa ${num} - ${proj.nome || ''}\r\n\r\n1. Copie a pasta dh_pat inteira para a raiz do pendrive. Se o painel nao mostrar o programa, copie tambem o ${num}.DST solto na raiz do pendrive.\r\n2. No painel: carregue o ${num}.DST com o carro na origem.\r\n3. ${nomeDxf}: gabarito para cortar (${opc.corte}, ${opc.material}).\r\n4. ${num}_ficha.html: ficha para imprimir (abra no navegador) e guardar junto do gabarito.\r\n5. PROVA_...dxf: 3 janelas (folga ${fmt(folgaProva - passoProva)} / ${fmt(folgaProva)} / ${fmt(folgaProva + passoProva)} mm) para testar o encaixe antes do acrilico.\r\n` });
    baixar(`${num}_${nomeSeguro(proj.nome)}.zip`, criarZip(arqs), 'application/zip');
    registrarNumero(num, proj.nome);
  };

  // ficha do programa (A4): abre numa aba para imprimir; se o navegador bloquear, baixa o arquivo
  const abrirFicha = () => {
    const html = fichaHTML(proj, programa, opc, VERSAO_APP, ajustes, alcance);
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const w = window.open(url, '_blank');
    if (!w) baixar(`${num}_ficha.html`, html, 'text/html');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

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
          <span className="text-xs text-slate-500">Vira o nome do arquivo (ex.: 101.DST). O programa anota cada número que você exporta.</span></label>
        {conflito && <div className="rounded-md bg-red-50 p-2 text-sm text-red-800">⚠ O número {num} já foi usado no projeto "{conflito.nome}" ({conflito.data}). Se gravar com o mesmo número, o painel substitui o programa antigo.
          <button className="btn ml-2" onClick={() => setProj({ ...proj, numero: String(proximoNumero()) })}>Usar o próximo livre ({proximoNumero()})</button></div>}
        <ul className="text-sm text-slate-700">
          <li>{programa.stats?.pecas || 0} peça(s), {programa.stats?.costuras || 0} costura(s), {programa.stats?.pontos || 0} pontos, {programa.stats?.cortes || 0} cortes</li>
          <li>Maior ponto: {(programa.stats?.maiorPonto || 0).toFixed(2)} mm · menor ponto: {(programa.stats?.menorPonto || 0).toFixed(2)} mm</li>
          <li>Tempo estimado por ciclo: {Math.round(programa.stats?.segundos || 0)} s</li>
          <li>Corte de linha gravado como: <b>{{ tajima: 'padrão DST (3 saltos)', parada: 'código de parada', nenhum: 'não gravado' }[m.corte]}</b> (ajuste em Máquina)</li>
        </ul>
        {!m.calibrada && <div className="rounded-md bg-amber-100 p-2 text-sm text-amber-900">⚠ A máquina "{m.nome}" ainda não foi calibrada. O programa pode sair espelhado, sem corte de linha ou deslocado. Faça o assistente na aba Máquina antes de costurar de verdade.</div>}
        {programa.avisos?.length > 0 && <ul className="rounded-md bg-red-50 p-2 text-sm text-red-800">{programa.avisos.map((a, i) => <li key={i}>⚠ {a}</li>)}</ul>}
        <button className="btn-p w-full" disabled={!pronto} onClick={baixarPacote} style={{ opacity: pronto ? 1 : 0.5 }}>Baixar TUDO ({num}.zip): programa na pasta dh_pat + gabarito + prova</button>
        <button className="btn w-full" disabled={!pronto} onClick={baixarDST} style={{ opacity: pronto ? 1 : 0.5 }}>Só o programa {num}.DST</button>
        <button className="btn w-full" disabled={!programa.stats?.pecas} onClick={abrirFicha}>Ficha do programa (imprimir e guardar com o gabarito)</button>
        {!pronto && <div className="text-sm text-red-700">{!(programa.stats?.pecas > 0) ? (proj.layout.length ? 'As peças da mesa não têm nenhum trecho de costura. Marque a costura em Peças e costura.' : 'Coloque pelo menos uma peça na Mesa (aba 1) para gerar o programa.') : 'Resolva os avisos em vermelho acima (peça fora da área, encostada em outra ou ponto perto da borda) antes de exportar.'}</div>}
      </div>
      {programa.stats?.pecas > 0 && <div className="card space-y-2 lg:col-span-2">
        <div className="font-semibold">Ajustes para fazer no painel (o arquivo DST não leva isso)</div>
        <div className="rounded-md bg-slate-50 p-2 text-sm">
          <b>Limite de área.</b> A partir da origem, este programa anda: <b>esquerda {alcance.esquerda} mm · direita {alcance.direita} mm · frente {alcance.frente} mm · fundo {alcance.fundo} mm</b>.
          <div className="text-xs text-slate-600">O limite de área do painel precisa ser pelo menos isso para cada lado, senão aparece o erro E-015 (fora da área). No manual do painel HA são os parâmetros N-2 (esquerda), N-3 (direita), N-4 e N-5 (Y para cima e para baixo); confira os códigos no seu painel antes de mudar.</div>
        </div>
        <div className="text-sm">
          <b>Velocidade por trecho.</b> {nLentos ? `${nLentos} trecho(s) (sugeridos nos cantos e curvas fechadas, e os que você definiu em Editar pontos):` : 'Nenhum trecho pede velocidade diferente.'}
          {nLentos > 0 && <ul className="mt-1 space-y-0.5">{ajustes.filter((a) => a.lentos.length).map((a) => (
            <li key={a.costura}>Costura {a.costura} (peça {a.rotulo}, {a.pontos} pontos): {a.lentos.map((t) => `pontos ${t.de} a ${t.ate} (${t.motivo}) → ${t.vel}`).join('; ')}</li>))}</ul>}
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <Check rotulo="Sugerir trechos lentos" valor={m.lentoAuto !== false} onChange={(v) => setM({ lentoAuto: v })} desc="Acha sozinho os cantos e as curvas fechadas. Desligue se a máquina já costura bem na velocidade normal." />
          <Num rotulo="Velocidade nesses trechos" unid="pontos/min" valor={m.velLenta} onChange={(v) => setM({ velLenta: v })} step={100} min={200} max={2700} desc="O painel aceita de 200 a 2700. Couro grosso ou canto vivo: 800 a 1200." />
          <Num rotulo="Curva fechada abaixo de" unid="mm de raio" valor={m.raioLento} onChange={(v) => setM({ raioLento: v })} step={1} min={1} desc="Curvas mais fechadas que isso entram como trecho lento." />
        </div>
        <ol className="list-decimal space-y-0.5 pl-5 text-xs text-slate-600">
          <li>No painel: Modificar → <b>Velocidade do trecho</b>.</li>
          <li>Ande com as setas até o 1º ponto do trecho (o painel mostra o número do ponto) → OK. Ande até o último → OK.</li>
          <li>Digite a velocidade → OK → <b>Salvar</b> com o mesmo número.</li>
          <li>Se depois mudar a forma aqui e carregar o DST de novo, a velocidade some: refaça estes ajustes. Na ficha impressa, os trechos aparecem em vermelho no desenho.</li>
        </ol>
        <div className="text-xs text-amber-800">A contagem de pontos começa em 1 na primeira descida da agulha de cada costura. Na primeira vez, confira no painel se o número bate; se o painel contar os saltos junto, o trecho aparece deslocado de poucos pontos.</div>
      </div>}
      <div className="card space-y-3">
        <div className="font-semibold">Gabarito para corte</div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Sel rotulo="Material" valor={opc.material} onChange={(v) => setO({ material: v })} opcoes={[['acrilico', 'Acrílico'], ['policarbonato', 'Policarbonato']]} desc="Policarbonato: só router." />
          <Sel rotulo="Onde vai cortar" valor={opc.corte} onChange={(v) => setO({ corte: v })} opcoes={[['router', 'Router (fresa)'], ['laser', 'Laser']]} />
          <Sel rotulo="Montagem" valor={String(opc.camadas)} onChange={(v) => setO({ camadas: +v })} opcoes={[['1', '1 placa: só a janela da peça (encaixe na pressão)'], ['3', '3 placas: base + encaixe + tampa'], ['2', '2 placas: base com rebaixo + tampa (router)']]} desc={opc.camadas === 1 ? 'A peça entra justa na janela e fica presa pela pressão. Espessura da placa: igual ou um pouco menor que a do couro.' : 'O rebaixo é fresado na profundidade do couro.'} />
          {opc.corte === 'laser' && <Num rotulo="Compensação do laser (meio feixe)" unid="mm" valor={opc.compLaser} onChange={(v) => setO({ compLaser: v })} step={0.01} min={0} desc="O laser queima metade do feixe para cada lado da linha. O programa desenha a janela menor e a placa maior essa medida. Laser CO2 em acrílico: 0,05 a 0,10. Se no SEU programa do laser já tem compensação (kerf), deixe 0." />}
          {opc.camadas === 1 && <Check rotulo="Meia-lua para o dedo" valor={opc.dedo} onChange={(v) => setO({ dedo: v })} desc="Recorte de meio círculo na borda da janela para tirar a peça. Vai sozinho para onde não tem costura e longe das quinas." />}
          {opc.corte === 'router' && <Num rotulo="Diâmetro da fresa" unid="mm" valor={opc.fresa} onChange={(v) => setO({ fresa: v })} step={0.5} desc="Os cantos internos saem com o raio da fresa." />}
          {opc.camadas !== 1 && <Num rotulo="Rasgo da agulha (base)" unid="mm" valor={opc.rasgoAgulha} onChange={(v) => setO({ rasgoAgulha: v })} step={0.5} desc="Largura do rasgo por onde a agulha atravessa a base." />}
          {opc.camadas !== 1 && <Num rotulo="Folga do calcador (tampa)" unid="mm" valor={opc.folgaCalcador} onChange={(v) => setO({ folgaCalcador: v })} step={0.1} desc="Sobra de cada lado do calcador no rasgo da tampa." />}
          {opc.camadas !== 1 && <Num rotulo="Rasgo passa da costura" unid="mm" valor={opc.prolongaRasgo} onChange={(v) => setO({ prolongaRasgo: v })} step={0.5} min={0} desc="Nas costuras que não fecham a volta, o rasgo continua esta medida depois do começo e do fim, para o calcador não bater. Mercado: 3 a 5 mm." />}
          {opc.camadas !== 1 && <Num rotulo="Material mínimo entre rasgos" unid="mm" valor={opc.entreRasgos} onChange={(v) => setO({ entreRasgos: v })} step={0.5} min={0} desc="Dois rasgos mais perto que isso viram um rasgo só (tira fina de acrílico quebra e prende a linha)." />}
          {opc.camadas !== 1 && <Check rotulo="Marcar onde colar a lixa" valor={opc.lixa} onChange={(v) => setO({ lixa: v })} desc={`Camada LIXA (só desenho, não corta): faixa de ${String(opc.larguraLixa).replace('.', ',')} mm dos dois lados do rasgo, onde se cola a lixa que segura o couro sem deixar escorregar.`} />}
        </div>
        {gab.erro ? <div className="rounded-md bg-red-50 p-2 text-sm text-red-800">{gab.erro}</div> : (
          <div className="text-sm text-slate-700">Placas: {gab.resumo?.placas.join(', ')} · {gab.resumo?.largura} × {gab.resumo?.altura} mm{opc.camadas !== 1 ? ` · rasgo da tampa ${gab.resumo?.rasgoTampa.toFixed(1)} mm` : ''} · {gab.resumo?.janelas} janela(s) · {gab.resumo?.furos} furo(s)</div>
        )}
        {gab.avisos?.length > 0 && <ul className="space-y-1 rounded-md bg-amber-50 p-2 text-sm text-amber-900">{gab.avisos.map((a, i) => <li key={i}>⚠ {a}</li>)}</ul>}
        <button className="btn-p w-full" onClick={baixarDXF} disabled={!gab.dxf} style={{ opacity: gab.dxf ? 1 : 0.5 }}>Baixar DXF do gabarito</button>
        <p className="text-xs text-slate-500">Camadas do arquivo, cada uma com uma cor: GRAVAR (textos e cruz da origem, só marcar), REBAIXO (fresar na profundidade do couro), CORTE_DENTRO (janelas, rasgos e furos: cortar POR DENTRO da linha), CORTE_FORA (contorno da placa: cortar POR FORA, sempre por último), LIXA e REFERENCIA (não cortar). No programa do laser/router, configure uma vez cada camada e salve como modelo.</p>
        <button className="btn w-full" onClick={baixarFolha} disabled={!geom.length}>Baixar folha 1:1 para imprimir</button>
        <p className="text-xs text-slate-500">Imprima em tamanho real e meça a régua de 100 mm. Coloque a peça e o gabarito cortado em cima para conferir antes da máquina.</p>
      </div>
      <div className="card space-y-3 lg:col-span-2">
        <div className="font-semibold">Ajuste do encaixe (janela apertada ou folgada)</div>
        <div className="text-sm">Os botões abaixo mudam a folga de <b>todas as peças que estão na mesa</b> (mesmo couro, mesma chapa). Para uma peça só, mude a folga dela em Peças e costura.</div>
        <div className="text-sm">Folga atual da janela: <b>{folgas.length ? folgas.map((f) => fmt(+f)).join(' / ') : fmt(folgaProva)} mm</b> <span className="text-slate-500">(0 = janela do tamanho exato da peça; + = maior; − = menor)</span></div>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn" onClick={() => mudarFolga(passoProva)}>Ficou APERTADO: abrir {String(passoProva).replace('.', ',')} mm</button>
          <button className="btn" onClick={() => mudarFolga(-passoProva)}>Ficou FOLGADO: fechar {String(passoProva).replace('.', ',')} mm</button>
          <span className="text-sm">passo:</span>{[0.05, 0.1, 0.2].map((v) => <button key={v} className={passoProva === v ? 'btn-p' : 'btn'} onClick={() => setPassoProva(v)}>{String(v).replace('.', ',')}</button>)}
        </div>
        <div className="rounded-md bg-slate-50 p-2 text-sm">
          <div className="font-semibold">Prova rápida: 3 janelas de uma vez</div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <select className="rounded-md border px-2 py-1.5" value={pecaProva} onChange={(e) => setPecaProva(e.target.value)}>{proj.pieces.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
            <button className="btn-p" onClick={baixarProva} disabled={!pecaProva}>Baixar prova ({fmt(folgaProva - passoProva)} / {fmt(folgaProva)} / {fmt(folgaProva + passoProva)} mm)</button>
          </div>
          {erroProva && <div className="mt-1 text-red-700">{erroProva}</div>}
          <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-slate-700">
            <li>Corte a prova no MESMO material e na MESMA máquina do gabarito (o laser e a router cortam diferente).</li>
            <li>Encaixe a peça de couro nas 3 janelas. A certa é a que segura firme sem empenar o couro e sem precisar forçar.</li>
            <li>Toque na folga escolhida:
              {[-1, 0, 1].map((k) => { const v = Math.round((folgaProva + k * passoProva) * 100) / 100; return <button key={k} className="btn ml-1" onClick={() => mudarFolga(0, v)}>{fmt(v)}</button>; })}
            </li>
            <li>Se a melhor foi uma das pontas (a mais apertada ou a mais folgada), baixe uma prova nova: ela já sai centrada na folga escolhida.</li>
          </ol>
          <div className="mt-1 text-xs text-slate-500">Apertado só num ponto (ex.: na tira)? Em Peças e costura, use "Mover trecho" naquele pedaço do contorno e afaste 0,1 mm. A folga daqui vale para a volta toda.</div>
        </div>
      </div>
      <div className="card lg:col-span-2">
        <div className="mb-1 font-semibold">Antes de costurar (sempre)</div>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
          <li>Descompacte o ZIP e copie a pasta <b>dh_pat</b> para a raiz do pendrive. Carregue o programa no painel com o carro na origem e aceite a conversão para NSP.</li>
          <li>Se o painel acusar "fora da área" (E-015 ou M-016), confira o limite de área do painel com os valores do quadro "Ajustes para fazer no painel".</li>
          <li>Confira no painel se o desenho e as medidas batem com a tela daqui.</li>
          <li>Monte o gabarito e leve a agulha até a cruz da origem pelo painel. Se não coincidir, corrija a origem no painel.</li>
          <li>Rode sem linha, em velocidade mínima, com as mãos longe do gabarito.</li>
          <li>Costure um retalho e meça antes de liberar a produção.</li>
        </ol>
      </div>
    </div>
  );
}
