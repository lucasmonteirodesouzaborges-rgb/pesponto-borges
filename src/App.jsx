import React, { useEffect, useMemo, useState } from 'react';
import { carregarAtual, salvarAtual, carregarMaquina, salvarMaquina, VERSAO_APP } from './store.js';
import { buildProgram } from './core/program.js';
import Mesa from './ui/Mesa.jsx';
import Pecas from './ui/Pecas.jsx';
import Maquina from './ui/Maquina.jsx';
import Exportar from './ui/Exportar.jsx';
import Projetos from './ui/Projetos.jsx';

const ABAS = [
  ['mesa', '1. Mesa'],
  ['pecas', '2. Peças e costura'],
  ['exportar', '3. Exportar'],
  ['projetos', 'Projetos e backup'],
  ['maquina', 'Máquina'],
];

export default function App() {
  const [proj, setProj] = useState(() => ({ ...carregarAtual(), machine: carregarMaquina() }));
  const [aba, setAba] = useState(() => (carregarAtual().pieces.length ? 'mesa' : 'pecas'));
  const [salvoOk, setSalvoOk] = useState(true);

  useEffect(() => { setSalvoOk(salvarAtual(proj)); }, [proj]);

  const programa = useMemo(() => {
    try { return buildProgram(proj); } catch (e) { return { erro: e.message, cmds: [], order: [], avisos: [e.message], probs: {}, stats: {} }; }
  }, [proj]);

  const setMaquina = (m) => { salvarMaquina(m); setProj((p) => ({ ...p, machine: m })); };

  return (
    <div className="mx-auto max-w-6xl p-2 sm:p-4">
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <img src="./icone.svg" className="h-9 w-9" alt="" />
          <div>
            <div className="text-lg font-bold leading-tight text-slate-900">Pesponto Borges</div>
            <div className="text-xs text-slate-500">{proj.machine.nome} · área {proj.machine.areaX} × {proj.machine.areaY} mm · {VERSAO_APP}</div>
          </div>
        </div>
        <input
          className="ml-auto w-48 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          value={proj.nome}
          onChange={(e) => setProj({ ...proj, nome: e.target.value })}
          title="Nome do projeto"
        />
      </header>
      {!salvoOk && (
        <div className="mb-3 rounded-md bg-red-100 p-2 text-sm text-red-800">
          O navegador não conseguiu guardar o projeto (memória cheia ou modo anônimo). Faça um backup em "Projetos e backup" agora.
        </div>
      )}
      <nav className="mb-3 flex gap-1 overflow-x-auto">
        {ABAS.map(([k, n]) => (
          <button key={k} onClick={() => setAba(k)}
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-semibold ${aba === k ? 'bg-blue-800 text-white' : 'bg-white text-slate-700 border border-slate-300'}`}>
            {n}
          </button>
        ))}
      </nav>
      {aba === 'mesa' && <Mesa proj={proj} setProj={setProj} programa={programa} irPara={setAba} />}
      {aba === 'pecas' && <Pecas proj={proj} setProj={setProj} irPara={setAba} />}
      {aba === 'exportar' && <Exportar proj={proj} setProj={setProj} programa={programa} />}
      {aba === 'projetos' && <Projetos proj={proj} setProj={setProj} irPara={setAba} />}
      {aba === 'maquina' && <Maquina maquina={proj.machine} setMaquina={setMaquina} />}
      <footer className="mt-6 text-center text-xs text-slate-400">Borges Soluções Industriais · os projetos ficam salvos neste aparelho</footer>
    </div>
  );
}
