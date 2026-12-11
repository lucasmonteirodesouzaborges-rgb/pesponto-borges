import React from 'react';
import { DEFAULT_MACHINE } from '../core/program.js';
import { testPrograms } from '../core/samples.js';
import { writeDST } from '../core/dst.js';
import { baixar } from '../store.js';
import { Num, Sel, Check } from './Campo.jsx';

export default function Maquina({ maquina, setMaquina }) {
  const m = maquina;
  const set = (ch) => setMaquina({ ...m, ...ch });
  return (
    <div className="space-y-3">
      <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
        Configure uma vez por máquina. Tudo aqui vale para todos os projetos. Os valores marcados "confirmar no teste" saem dos arquivos de teste abaixo.
      </div>
      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="campo block text-sm sm:col-span-2 lg:col-span-3"><span className="font-semibold">Nome da máquina</span>
          <input value={m.nome} onChange={(e) => set({ nome: e.target.value })} /></label>
        <Num rotulo="Largura da área (X)" unid="mm" valor={m.areaX} onChange={(v) => set({ areaX: v })} step={1} desc="Curso da máquina da esquerda para a direita. TC-3520: 350 mm." />
        <Num rotulo="Profundidade da área (Y)" unid="mm" valor={m.areaY} onChange={(v) => set({ areaY: v })} step={1} desc="Curso da frente para o fundo. TC-3520: 200 mm." />
        <Num rotulo="Origem: distância da esquerda" unid="mm" valor={m.origemX} onChange={(v) => set({ origemX: v })} step={0.5} desc="Onde a agulha fica quando a máquina vai para a origem. Confirmar no teste." />
        <Num rotulo="Origem: distância da frente" unid="mm" valor={m.origemY} onChange={(v) => set({ origemY: v })} step={0.5} desc="Mesma origem, medida a partir da borda da frente da área. Confirmar no teste." />
        <Num rotulo="Margem do calcador" unid="mm" valor={m.margem} onChange={(v) => set({ margem: v })} step={0.5} desc="Folga mínima entre a costura e o limite da área. Use o raio do calcador + 1 mm." />
        <Num rotulo="Faixa livre da barra de arraste" unid="mm" valor={m.faixaBarra} onChange={(v) => set({ faixaBarra: v })} step={1} desc="Parte do fundo da área onde a garra prende o gabarito; nada é costurado ali." />
        <Num rotulo="Distância mínima entre janelas" unid="mm" valor={m.espacoJanelas} onChange={(v) => set({ espacoJanelas: v })} step={0.5} desc="Material que sobra entre uma janela e outra do gabarito. Menos que 5 mm deixa a placa fraca." />
        <Num rotulo="Maior ponto aceito" unid="mm" valor={m.passoMax} onChange={(v) => set({ passoMax: v })} step={0.1} desc="Limite do formato DST: 12,1 mm. Não aumente." />
        <Num rotulo="Menor ponto sem aviso" unid="mm" valor={m.pontoMin} onChange={(v) => set({ pontoMin: v })} step={0.1} desc="Abaixo disso o software avisa: ponto curto demais pode picotar o couro." />
        <Num rotulo="Velocidade média" unid="pontos/min" valor={m.ppm} onChange={(v) => set({ ppm: v })} step={50} desc="Só para estimar o tempo de cada ciclo." />
        <Sel rotulo="Como gravar o corte de linha" valor={m.corte} onChange={(v) => set({ corte: v })}
          opcoes={[['tajima', 'Padrão DST: 3 saltos (arquivo T1)'], ['parada', 'Código de parada (arquivo T3)'], ['nenhum', 'Não gravar; corte pelo painel (arquivo T2)']]}
          desc="Use o jeito que funcionou no teste: o arquivo em que a máquina cortou a linha entre as duas costuras." />
        <div className="space-y-2">
          <Check rotulo="Inverter eixo X" valor={m.inverterX} onChange={(v) => set({ inverterX: v })} desc="Marque se, no teste T4 (L), a perna de 60 mm saiu para a esquerda." />
          <Check rotulo="Inverter eixo Y" valor={m.inverterY} onChange={(v) => set({ inverterY: v })} desc="Marque se a perna de 30 mm saiu para a frente (para o operador)." />
          <Check rotulo="Voltar para a origem no fim" valor={m.voltarOrigem} onChange={(v) => set({ voltarOrigem: v })} desc="A agulha volta para a origem ao terminar o ciclo." />
        </div>
      </div>
      <div className="card space-y-2">
        <div className="font-semibold">Arquivos de teste da máquina</div>
        <p className="text-sm text-slate-600">Grave no pendrive, carregue no painel e rode primeiro <b>sem linha e em velocidade mínima</b>. Cada arquivo responde uma pergunta:</p>
        <ul className="space-y-1 text-sm">
          {testPrograms().map((t) => (
            <li key={t.nome} className="flex flex-wrap items-center gap-2">
              <button className="btn" onClick={() => baixar(`${t.nome}.DST`, writeDST(t.cmds, { nome: t.nome, corte: t.corte, inverterX: m.inverterX, inverterY: m.inverterY }).bytes)}>Baixar {t.nome}.DST</button>
              <span className="text-slate-600">{t.desc}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-500">T1, T2 e T3: duas linhas de 50 mm, 20 mm uma da outra. Veja em qual delas a máquina corta a linha entre as costuras. T4: confere o sentido dos eixos.</p>
      </div>
      <button className="btn" onClick={() => { if (confirm('Voltar todos os valores da máquina para o padrão da Tecneo TC-3520?')) setMaquina({ ...DEFAULT_MACHINE }); }}>Restaurar padrão da TC-3520</button>
    </div>
  );
}
