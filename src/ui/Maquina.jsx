import React, { useState } from 'react';
import { DEFAULT_MACHINE, nomesLimites } from '../core/program.js';
import { testPrograms } from '../core/samples.js';
import { writeDST } from '../core/dst.js';
import { baixar, listarMaquinas, ativarMaquina, removerMaquina } from '../store.js';
import { Num, Sel, Check } from './Campo.jsx';
import { DEFAULT_PLACA, lerFuros } from '../core/gabarito.js';

// Arquivos de teste saem SEMPRE "crus" (sem inversão nem correção), para medir a máquina como ela é.
const baixarTeste = (t) => baixar(`${t.nome}.DST`, writeDST(t.cmds, { nome: t.nome, corte: t.corte }).bytes);

function Opcao({ ativo, onClick, children }) {
  return <button onClick={onClick} className={`rounded-lg border-2 px-3 py-2 text-left text-sm ${ativo ? 'border-green-600 bg-green-50 font-semibold' : 'border-slate-300 bg-white'}`}>{children}</button>;
}

function Assistente({ m, set, fechar }) {
  const [passo, setPasso] = useState(0);
  const [r, setR] = useState({ x: null, y: null, med60: '', med30: '', t1: null, t3: null, origem: null, calc: m.diamCalcador || '' });
  const testes = testPrograms();
  const passos = ['Preparar', 'Eixos (T4)', 'Medida (T4)', 'Corte de linha', 'Origem', 'Calcador', 'Concluir'];

  const concluir = () => {
    const ch = { calibrada: true, calibradaEm: new Date().toISOString() };
    if (r.x) ch.inverterX = r.x === 'esquerda';
    if (r.y) ch.inverterY = r.y === 'frente';
    const e60 = parseFloat(String(r.med60).replace(',', '.')), e30 = parseFloat(String(r.med30).replace(',', '.'));
    ch.escalaX = e60 > 0 && Math.abs(e60 - 60) <= 6 ? Math.round((60 / e60) * 10000) / 10000 : 1;
    ch.escalaY = e30 > 0 && Math.abs(e30 - 30) <= 3 ? Math.round((30 / e30) * 10000) / 10000 : 1;
    if (r.t1 === 'sim') ch.corte = 'tajima';
    else if (r.t3 === 'cortou' || r.t3 === 'parou') ch.corte = 'parada';
    else if (r.t3 === 'nada') ch.corte = 'nenhum';
    const ox = { 'centro-frente': [m.areaX / 2, 0], 'esq-frente': [0, 0], centro: [m.areaX / 2, m.areaY / 2], 'esq-fundo': [0, m.areaY] }[r.origem];
    if (ox) { ch.origemX = ox[0]; ch.origemY = ox[1]; }
    const c = parseFloat(String(r.calc).replace(',', '.'));
    if (c > 0) { ch.diamCalcador = c; ch.margem = Math.round((c / 2 + 1) * 10) / 10; }
    set(ch);
    fechar();
  };

  const pode = [true, r.x && r.y, true, r.t1 === 'sim' || r.t3, r.origem, true, true][passo];

  return (
    <div className="card space-y-3 border-2 border-blue-700">
      <div className="flex flex-wrap gap-1 text-xs">
        {passos.map((p, i) => <span key={p} className={`rounded px-2 py-1 ${i === passo ? 'bg-blue-800 text-white' : i < passo ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-500'}`}>{i + 1}. {p}</span>)}
      </div>

      {passo === 0 && <div className="space-y-2 text-sm">
        <p><b>Por que calibrar:</b> o arquivo DST é padrão, mas cada máquina interpreta três coisas do seu jeito: para que lado anda cada eixo, como entende o corte de linha e onde fica a origem. Errar qualquer uma faz a costura sair espelhada, sem corte ou fora do lugar. Este assistente descobre isso uma vez e guarda para esta máquina.</p>
        <p><b>Baixe os 4 arquivos</b> e copie para o pendrive, na pasta onde o painel procura os programas:</p>
        <div className="flex flex-wrap gap-2">{testes.map((t) => <button key={t.nome} className="btn" onClick={() => baixarTeste(t)}>{t.nome}.DST</button>)}</div>
        <ul className="list-disc pl-5 text-slate-700">
          <li>Use a placa padrão da máquina com um retalho de couro ou papelão preso.</li>
          <li>Primeiro rode cada arquivo <b>sem linha e em velocidade mínima</b>, com as mãos longe. Depois, com linha, só os que pedirem.</li>
          <li>Ao carregar, se o painel perguntar se converte o formato, confirme.</li>
          <li>Painel Dahao: se o pendrive não mostrar os arquivos, coloque-os dentro de uma pasta chamada <b>dh_pat</b>.</li>
          <li>Para rodar sem costurar, use a tecla de <b>costura de teste</b> do painel (Trial sewing).</li>
        </ul>
      </div>}

      {passo === 1 && <div className="space-y-3 text-sm">
        <p>Rode o <b>T4EIXOS</b>, com linha, num retalho. Ele faz um "L": uma perna de 60 mm e outra de 30 mm, saindo do mesmo canto.</p>
        <div><b>A perna comprida (60 mm) foi para qual lado, olhando da posição do operador?</b>
          <div className="mt-1 grid grid-cols-2 gap-2"><Opcao ativo={r.x === 'direita'} onClick={() => setR({ ...r, x: 'direita' })}>Para a direita</Opcao><Opcao ativo={r.x === 'esquerda'} onClick={() => setR({ ...r, x: 'esquerda' })}>Para a esquerda</Opcao></div></div>
        <div><b>A perna curta (30 mm) foi para onde?</b>
          <div className="mt-1 grid grid-cols-2 gap-2"><Opcao ativo={r.y === 'fundo'} onClick={() => setR({ ...r, y: 'fundo' })}>Para o fundo (longe de mim)</Opcao><Opcao ativo={r.y === 'frente'} onClick={() => setR({ ...r, y: 'frente' })}>Para a frente (na minha direção)</Opcao></div></div>
      </div>}

      {passo === 2 && <div className="space-y-3 text-sm">
        <p>No mesmo retalho do T4, meça com régua ou paquímetro, do primeiro ao último furo de cada perna. Se não tiver como medir agora, deixe em branco.</p>
        <div className="grid grid-cols-2 gap-3">
          <Num rotulo="Perna comprida mediu" unid="mm" valor={r.med60} onChange={(v) => setR({ ...r, med60: v })} desc="Deveria dar 60 mm." />
          <Num rotulo="Perna curta mediu" unid="mm" valor={r.med30} onChange={(v) => setR({ ...r, med30: v })} desc="Deveria dar 30 mm." />
        </div>
        <p className="text-xs text-slate-500">Diferença de até 10% é corrigida automaticamente. Diferença maior indica problema mecânico ou de parâmetro do painel: nesse caso a correção não é aplicada.</p>
      </div>}

      {passo === 3 && <div className="space-y-3 text-sm">
        <p>Rode o <b>T1CORTE</b> com linha. São duas linhas de 50 mm, 20 mm uma da outra.</p>
        <div><b>Entre a primeira e a segunda linha, a máquina cortou a linha sozinha?</b>
          <div className="mt-1 grid grid-cols-2 gap-2"><Opcao ativo={r.t1 === 'sim'} onClick={() => setR({ ...r, t1: 'sim', t3: null })}>Sim, cortou</Opcao><Opcao ativo={r.t1 === 'nao'} onClick={() => setR({ ...r, t1: 'nao' })}>Não cortou (só pulou, com a linha esticada)</Opcao></div></div>
        {r.t1 === 'nao' && <div><p>Então rode o <b>T3PARADA</b> com linha. <b>O que aconteceu entre as duas linhas?</b></p>
          <div className="mt-1 grid gap-2 sm:grid-cols-3">
            <Opcao ativo={r.t3 === 'cortou'} onClick={() => setR({ ...r, t3: 'cortou' })}>Cortou a linha</Opcao>
            <Opcao ativo={r.t3 === 'parou'} onClick={() => setR({ ...r, t3: 'parou' })}>Parou e esperou eu apertar (sem cortar)</Opcao>
            <Opcao ativo={r.t3 === 'nada'} onClick={() => setR({ ...r, t3: 'nada' })}>Nada, só pulou</Opcao>
          </div>
          {r.t3 === 'parou' && <p className="mt-2 text-amber-800">A máquina vai parar entre as costuras para você cortar ou apertar o pedal. Dá para trocar a parada por corte depois, no próprio painel.</p>}
          {r.t3 === 'nada' && <p className="mt-2 text-amber-800">O corte não será gravado no arquivo. Solução pelo painel Dahao: ligue o parâmetro <b>B-8 (corte antes do avanço)</b>, que corta a linha sozinho antes de cada salto entre costuras, e o <b>B-9 (corte no fim da costura)</b>. Depois rode o T2SALTO de novo para confirmar.</p>}
        </div>}
      </div>}

      {passo === 4 && <div className="space-y-3 text-sm">
        <p>A <b>origem</b> é o ponto onde a agulha fica quando a máquina "vai para a origem" (ao ligar ou pela tecla de origem). Todo programa é medido a partir dela. Leve a máquina para a origem e veja onde a agulha fica dentro da área de costura:</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Opcao ativo={r.origem === 'centro-frente'} onClick={() => setR({ ...r, origem: 'centro-frente' })}>No meio, na frente (perto do operador)</Opcao>
          <Opcao ativo={r.origem === 'esq-frente'} onClick={() => setR({ ...r, origem: 'esq-frente' })}>No canto esquerdo da frente</Opcao>
          <Opcao ativo={r.origem === 'centro'} onClick={() => setR({ ...r, origem: 'centro' })}>No centro da área</Opcao>
          <Opcao ativo={r.origem === 'esq-fundo'} onClick={() => setR({ ...r, origem: 'esq-fundo' })}>No canto esquerdo do fundo</Opcao>
          <Opcao ativo={r.origem === 'outro'} onClick={() => setR({ ...r, origem: 'outro' })}>Outro lugar (vou medir)</Opcao>
        </div>
        {r.origem === 'outro' && <div className="grid grid-cols-2 gap-3">
          <Num rotulo="Distância da esquerda" unid="mm" valor={m.origemX} onChange={(v) => set({ origemX: v })} desc="Do limite esquerdo da área até a agulha." />
          <Num rotulo="Distância da frente" unid="mm" valor={m.origemY} onChange={(v) => set({ origemY: v })} desc="Da borda da frente da área até a agulha." />
        </div>}
        <p className="text-xs text-slate-500">Não precisa ser exato aqui: o gabarito leva uma cruz gravada na origem e, antes de cada programa novo, você confere a agulha em cima dela pelo painel.</p>
      </div>}

      {passo === 5 && <div className="space-y-3 text-sm">
        <Num rotulo="Diâmetro externo do calcador" unid="mm" valor={r.calc} onChange={(v) => setR({ ...r, calc: v })} step={0.1}
          desc="Meça com paquímetro o pezinho que desce junto com a agulha. Define a largura do rasgo do gabarito e a margem até o limite da área. Pode deixar em branco e preencher depois." />
      </div>}

      {passo === 6 && <div className="space-y-1 text-sm">
        <p className="font-semibold">Resumo do que será gravado para "{m.nome}":</p>
        <ul className="list-disc pl-5">
          <li>Eixo X: {r.x === 'esquerda' ? 'invertido' : 'normal'} · Eixo Y: {r.y === 'frente' ? 'invertido' : 'normal'}</li>
          <li>Correção de medida: {r.med60 ? `X ${r.med60} mm medidos` : 'sem medida (1:1)'}, {r.med30 ? `Y ${r.med30} mm medidos` : 'sem medida (1:1)'}</li>
          <li>Corte de linha: {r.t1 === 'sim' ? 'padrão DST (3 saltos)' : r.t3 === 'nada' ? 'não gravado (inserir no painel)' : 'código de parada'}</li>
          <li>Origem: {{ 'centro-frente': 'meio da frente', 'esq-frente': 'canto esquerdo da frente', centro: 'centro', 'esq-fundo': 'canto esquerdo do fundo', outro: `${m.origemX} mm da esquerda, ${m.origemY} mm da frente` }[r.origem]}</li>
          {r.calc ? <li>Calcador {r.calc} mm → margem até o limite da área {Math.round((parseFloat(r.calc) / 2 + 1) * 10) / 10} mm</li> : null}
        </ul>
        <p className="pt-1 text-slate-600">Depois de salvar, baixe de novo o T1CORTE pela aba Exportar de um projeto de teste e confirme que sai certo.</p>
      </div>}

      <div className="flex flex-wrap gap-2 pt-2">
        <button className="btn" onClick={passo ? () => setPasso(passo - 1) : fechar}>{passo ? '← Voltar' : 'Cancelar'}</button>
        {passo < 6
          ? <button className="btn-p" disabled={!pode} style={{ opacity: pode ? 1 : 0.5 }} onClick={() => setPasso(passo + 1)}>Próximo →</button>
          : <button className="btn-v" onClick={concluir}>Salvar calibração</button>}
      </div>
    </div>
  );
}

export default function Maquina({ maquina, setMaquina }) {
  const m = maquina;
  const [lista, setLista] = useState(listarMaquinas());
  const [assist, setAssist] = useState(false);
  const [avancado, setAvancado] = useState(false);
  const set = (ch) => { setMaquina({ ...m, ...ch }); setTimeout(() => setLista(listarMaquinas()), 0); };

  const trocar = (id) => { setMaquina(ativarMaquina(id)); setLista(listarMaquinas()); };
  const nova = (copiar) => {
    const nome = prompt('Nome da nova máquina (ex.: Tecneo TC-6040 do cliente X):', copiar ? `${m.nome} (cópia)` : '');
    if (!nome) return;
    const base = copiar ? { ...m } : { ...DEFAULT_MACHINE };
    setMaquina({ ...base, nome, id: 'maq' + Date.now().toString(36), calibrada: false, calibradaEm: null });
    setTimeout(() => setLista(listarMaquinas()), 0);
  };
  const apagar = () => {
    if (lista.length < 2) return alert('Precisa existir pelo menos uma máquina.');
    if (!confirm(`Apagar a máquina "${m.nome}" e a calibração dela?`)) return;
    removerMaquina(m.id); setMaquina(listarMaquinas()[0] && ativarMaquina(listarMaquinas()[0].id)); setLista(listarMaquinas());
  };

  return (
    <div className="space-y-3">
      <div className="card space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">Máquina em uso:</span>
          <select className="rounded-md border border-slate-300 px-2 py-2 text-sm" value={m.id} onChange={(e) => trocar(e.target.value)}>
            {lista.map((x) => <option key={x.id} value={x.id}>{x.nome}{x.calibrada ? ' ✓' : ' (não calibrada)'}</option>)}
          </select>
          <button className="btn" onClick={() => nova(false)}>+ Nova máquina</button>
          <button className="btn" onClick={() => nova(true)}>Duplicar</button>
          <button className="btn text-red-700" onClick={apagar}>Apagar</button>
        </div>
        <p className="text-xs text-slate-500">Cada máquina guarda a própria área e calibração. Os programas exportados usam a máquina em uso.</p>
        <div className={`rounded-md p-2 text-sm ${m.calibrada ? 'bg-green-50 text-green-900' : 'bg-amber-100 text-amber-900'}`}>
          {m.calibrada ? `✓ Calibrada em ${new Date(m.calibradaEm).toLocaleDateString('pt-BR')}.` : '⚠ Esta máquina ainda não foi calibrada. Faça o assistente antes de costurar programas de verdade.'}
        </div>
        {!assist && <button className="btn-p" onClick={() => setAssist(true)}>{m.calibrada ? 'Refazer calibração' : 'Calibrar esta máquina (passo a passo)'}</button>}
      </div>

      {assist && <Assistente m={m} set={set} fechar={() => { setAssist(false); setLista(listarMaquinas()); }} />}

      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="campo block text-sm sm:col-span-2 lg:col-span-3"><span className="font-semibold">Nome da máquina</span>
          <input value={m.nome} onChange={(e) => set({ nome: e.target.value })} /></label>
        <Num rotulo="Largura da área (X)" unid="mm" valor={m.areaX} onChange={(v) => set({ areaX: v })} step={1} desc="Curso da esquerda para a direita. Normalmente está no modelo: 3520 = 350 mm, 6040 = 600 mm." />
        <Num rotulo="Profundidade da área (Y)" unid="mm" valor={m.areaY} onChange={(v) => set({ areaY: v })} step={1} desc="Curso da frente para o fundo. 3520 = 200 mm, 6040 = 400 mm." />
        <Num rotulo="Folga mínima da agulha" unid="mm" valor={m.folgaAgulha ?? 0.8} onChange={(v) => set({ folgaAgulha: v })} step={0.1} min={0.3} desc="Nenhum ponto (nem de arremate) pode ficar mais perto que isso da borda da janela do gabarito. Metade da grossura da agulha + segurança. Agulha 100–110: 0,8 mm. O programa não deixa gerar o DST se algum ponto passar disso." />
        <Num rotulo="Distância mínima entre janelas" unid="mm" valor={m.espacoJanelas} onChange={(v) => set({ espacoJanelas: v })} step={0.5} desc="Material entre uma janela e outra do gabarito. Menos que 5 mm deixa a placa fraca." />
        <Num rotulo="Faixa livre da barra de arraste" unid="mm" valor={m.faixaBarra} onChange={(v) => set({ faixaBarra: v })} step={1} desc="Parte do fundo da área onde a garra prende o gabarito; nada é costurado ali." />
        <Num rotulo="Velocidade média" unid="pontos/min" valor={m.ppm} onChange={(v) => set({ ppm: v })} step={50} desc="Só para estimar o tempo de cada ciclo." />
      </div>

      <div className="card space-y-2">
        <div className="font-semibold">Limite de área do painel (parâmetros 460/461)</div>
        <p className="text-xs text-slate-500">Quanto o painel deixa a costura ir para cada lado, a partir da origem. Se o arquivo passar disso, a máquina dá <b>M-111</b>. Valores atuais = programa 102, que carregou. Quando conseguir a senha e aumentar o 460/461 no painel, coloque aqui os mesmos valores.</p>
        <Check rotulo="Respeitar o limite do painel" valor={m.limPainel?.ativo !== false} onChange={(v) => set({ limPainel: { ...DEFAULT_MACHINE.limPainel, ...m.limPainel, ativo: v } })} desc="Ligado: a Mesa mostra o retângulo vermelho, o Organizar automático fica dentro dele e o arquivo não sai se passar." />
        {m.limPainel?.ativo !== false && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {['xMais', 'xMenos', 'yMais', 'yMenos'].map((k) => (
            <Num key={k} rotulo={`Para a ${nomesLimites(m)[k]}`} unid="mm" valor={(m.limPainel || DEFAULT_MACHINE.limPainel)[k]} step={0.5} min={1}
              onChange={(v) => set({ limPainel: { ...DEFAULT_MACHINE.limPainel, ...m.limPainel, [k]: v } })}
              desc={`Até onde o ponto pode ir para a ${nomesLimites(m)[k]}, medido da origem.`} />
          ))}
        </div>}
      </div>

      <PlacaGabarito m={m} set={set} />

      <div className="card space-y-3">
        <button className="text-sm font-semibold text-blue-800" onClick={() => setAvancado(!avancado)}>{avancado ? '▾' : '▸'} Ajustes avançados (preenchidos pelo assistente)</button>
        {avancado && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Num rotulo="Origem: distância da esquerda" unid="mm" valor={m.origemX} onChange={(v) => set({ origemX: v })} step={0.5} desc="Onde a agulha fica na origem, medido do limite esquerdo da área." />
          <Num rotulo="Origem: distância da frente" unid="mm" valor={m.origemY} onChange={(v) => set({ origemY: v })} step={0.5} desc="Mesma origem, medida da borda da frente." />
          <Num rotulo="Margem do calcador" unid="mm" valor={m.margem} onChange={(v) => set({ margem: v })} step={0.5} desc="Folga entre a costura e o limite da área. Raio do calcador + 1 mm." />
          <Sel rotulo="Como gravar o corte de linha" valor={m.corte} onChange={(v) => set({ corte: v })}
            opcoes={[['tajima', 'Padrão DST: 3 saltos (T1)'], ['parada', 'Código de parada (T3)'], ['nenhum', 'Não gravar; cortes pelo painel (T2)']]} desc="O jeito que funcionou no teste de corte." />
          <Num rotulo="Correção de medida X" valor={m.escalaX} onChange={(v) => set({ escalaX: v })} step={0.0001} desc="1 = sem correção. Calculado pela perna de 60 mm do T4." />
          <Num rotulo="Correção de medida Y" valor={m.escalaY} onChange={(v) => set({ escalaY: v })} step={0.0001} desc="1 = sem correção. Calculado pela perna de 30 mm do T4." />
          <Num rotulo="Maior ponto aceito" unid="mm" valor={m.passoMax} onChange={(v) => set({ passoMax: v })} step={0.1} desc="Limite do formato DST: 12,1 mm. Não aumente." />
          <Num rotulo="Menor ponto sem aviso" unid="mm" valor={m.pontoMin} onChange={(v) => set({ pontoMin: v })} step={0.1} desc="Abaixo disso o software avisa (risco de picotar o couro)." />
          <div className="space-y-2">
            <Check rotulo="Inverter eixo X" valor={m.inverterX} onChange={(v) => set({ inverterX: v })} desc="Marcado se, no T4, a perna de 60 mm foi para a esquerda." />
            <Check rotulo="Inverter eixo Y" valor={m.inverterY} onChange={(v) => set({ inverterY: v })} desc="Marcado se a perna de 30 mm veio para a frente." />
            <Check rotulo="Voltar para a origem no fim" valor={m.voltarOrigem} onChange={(v) => set({ voltarOrigem: v })} desc="A agulha volta à origem ao terminar o ciclo." />
          </div>
        </div>}
      </div>
    </div>
  );
}

function PlacaGabarito({ m, set }) {
  const pl = { ...DEFAULT_PLACA, largura: m.areaX + 40, altura: m.areaY + 40, ...(m.placa || {}) };
  const setP = (ch) => set({ placa: { ...pl, ...ch } });
  const furos = lerFuros(pl.furos);
  return (
    <div className="card space-y-3">
      <div className="font-semibold">Placa do gabarito (copiada da placa padrão da máquina)</div>
      <div className={`rounded-md p-2 text-sm ${pl.cadastrada ? 'bg-green-50 text-green-900' : 'bg-amber-100 text-amber-900'}`}>
        {pl.cadastrada ? '✓ Medidas cadastradas: o gabarito sai pronto para cortar no material definitivo.' : '⚠ Ainda provisório. Tire a placa padrão de alumínio da máquina, meça e preencha abaixo. Até lá, corte só gabarito de prova (papelão ou MDF).'}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Num rotulo="Largura da placa" unid="mm" valor={pl.largura} onChange={(v) => setP({ largura: v })} step={0.5} desc="Da esquerda para a direita, olhando da posição do operador." />
        <Num rotulo="Profundidade da placa" unid="mm" valor={pl.altura} onChange={(v) => setP({ altura: v })} step={0.5} desc="Da borda da frente até a borda do fundo." />
        <Num rotulo="Raio dos cantos" unid="mm" valor={pl.raioCanto} onChange={(v) => setP({ raioCanto: v })} step={0.5} desc="Arredondamento dos 4 cantos da placa." />
        <Num rotulo="Área de costura: distância da borda esquerda" unid="mm" valor={pl.areaX} onChange={(v) => setP({ areaX: v })} step={0.5} desc="Com a placa montada: da borda esquerda da placa até o limite esquerdo onde a agulha alcança." />
        <Num rotulo="Área de costura: distância da borda da frente" unid="mm" valor={pl.areaY} onChange={(v) => setP({ areaY: v })} step={0.5} desc="Da borda da frente da placa até o limite da frente onde a agulha alcança." />
      </div>
      <label className="campo block text-sm"><span className="font-semibold">Furos de fixação (um por linha: X ; Y ; diâmetro, em mm)</span>
        <textarea className="w-full rounded-md border border-slate-300 p-2 font-mono text-sm" rows={4} value={pl.furos} placeholder={'15;225;6\n375;225;6'} onChange={(e) => setP({ furos: e.target.value })} />
        <span className="text-xs text-slate-500">X e Y medidos do canto esquerdo da frente da placa até o centro do furo. Inclua pinos e furos de parafuso. {furos.length} furo(s) lido(s).</span></label>
      <Check rotulo="Medidas conferidas com a placa real" valor={pl.cadastrada} onChange={(v) => setP({ cadastrada: v })} desc="Marque só depois de medir. Sem isso o software avisa que o gabarito é provisório." />
    </div>
  );
}
