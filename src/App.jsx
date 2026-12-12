import React, { useEffect, useMemo, useRef, useState } from 'react';
import { carregarAtual, salvarAtual, carregarMaquina, salvarMaquina, VERSAO_APP } from './store.js';
import { buildProgram } from './core/program.js';
import Mesa from './ui/Mesa.jsx';
import Pecas from './ui/Pecas.jsx';
import Maquina from './ui/Maquina.jsx';
import Exportar from './ui/Exportar.jsx';
import Editor from './ui/Editor.jsx';
import Projetos from './ui/Projetos.jsx';

const ABAS = [
  ['mesa', '1. Mesa'],
  ['pecas', '2. Peças e costura'],
  ['editor', '3. Editar pontos'],
  ['exportar', '4. Exportar'],
  ['projetos', 'Projetos e backup'],
  ['maquina', 'Máquina'],
];

export default function App() {
  const [proj, setProjBruto] = useState(() => ({ ...carregarAtual(), machine: carregarMaquina() }));
  // ---- desfazer / refazer (vale para tudo do projeto; a máquina fica como está, porque é salva à parte)
  const atualRef = useRef(proj);
  atualRef.current = proj;
  const hist = useRef({ antes: [], depois: [], t: 0 });
  const [, setNHist] = useState(0);
  const setProj = (v) => {
    const prev = atualRef.current;
    const next = typeof v === 'function' ? v(prev) : v;
    if (next === prev) return;
    const h = hist.current, agora = Date.now();
    // mudanças seguidas na mesma coisa (arrastar peça, digitar, mexer no controle deslizante) contam como uma só;
    // cada ação do editor de pontos é sempre um passo próprio
    const chaves = Object.keys(next).filter((c) => next[c] !== prev[c]).sort().join(',');
    if (agora - h.t > 700 || chaves !== h.chaves || chaves.includes('edicoes')) { h.antes.push(prev); if (h.antes.length > 80) h.antes.shift(); }
    h.t = agora; h.chaves = chaves; h.depois = [];
    atualRef.current = next;
    setProjBruto(next); setNHist((n) => n + 1);
  };
  const desfazer = () => {
    const h = hist.current; if (!h.antes.length) return;
    const cur = atualRef.current, ant = h.antes.pop();
    h.depois.push(cur); h.t = 0;
    const next = { ...ant, machine: cur.machine };
    atualRef.current = next; setProjBruto(next); setNHist((n) => n + 1);
  };
  const refazer = () => {
    const h = hist.current; if (!h.depois.length) return;
    const cur = atualRef.current, prox = h.depois.pop();
    h.antes.push(cur); h.t = 0;
    const next = { ...prox, machine: cur.machine };
    atualRef.current = next; setProjBruto(next); setNHist((n) => n + 1);
  };
  useEffect(() => {
    const k = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return; // dentro do campo, o Ctrl+Z é do próprio campo
      if (!(e.ctrlKey || e.metaKey)) return;
      const z = e.key.toLowerCase();
      if (z === 'z' && !e.shiftKey) { e.preventDefault(); desfazer(); }
      else if (z === 'y' || (z === 'z' && e.shiftKey)) { e.preventDefault(); refazer(); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  const [aba, setAba] = useState(() => (carregarAtual().pieces.length ? 'mesa' : 'pecas'));
  const [salvoOk, setSalvoOk] = useState(true);

  useEffect(() => { setSalvoOk(salvarAtual(proj)); }, [proj]);

  const programa = useMemo(() => {
    try { return buildProgram(proj); } catch (e) { return { erro: e.message, cmds: [], order: [], avisos: [e.message], probs: {}, stats: {} }; }
  }, [proj]);

  const setMaquina = (m) => { salvarMaquina(m); atualRef.current = { ...atualRef.current, machine: m }; setProjBruto(atualRef.current); };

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
        <div className="ml-auto flex gap-1">
          <button className="btn px-2" disabled={!hist.current.antes.length} style={{ opacity: hist.current.antes.length ? 1 : 0.4 }} onClick={desfazer} title="Desfazer (Ctrl+Z)">↶ Desfazer</button>
          <button className="btn px-2" disabled={!hist.current.depois.length} style={{ opacity: hist.current.depois.length ? 1 : 0.4 }} onClick={refazer} title="Refazer (Ctrl+Y)">↷ Refazer</button>
        </div>
        <input
          className="w-48 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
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
      {aba === 'editor' && <Editor proj={proj} setProj={setProj} programa={programa} irPara={setAba} />}
      {aba === 'exportar' && <Exportar proj={proj} setProj={setProj} programa={programa} />}
      {aba === 'projetos' && <Projetos proj={proj} setProj={setProj} irPara={setAba} />}
      {aba === 'maquina' && <Maquina maquina={proj.machine} setMaquina={setMaquina} />}
      <footer className="mt-6 text-center text-xs text-slate-400">Borges Soluções Industriais · os projetos ficam salvos neste aparelho</footer>
    </div>
  );
}
