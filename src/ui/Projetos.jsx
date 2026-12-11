import React, { useRef, useState } from 'react';
import { biblioteca, salvarNaBiblioteca, removerDaBiblioteca, novoProjeto, backupCompleto, restaurarBackup, carregarAtual, carregarMaquina, migrar, baixar } from '../store.js';

export default function Projetos({ proj, setProj, irPara }) {
  const [lista, setLista] = useState(biblioteca());
  const [msg, setMsg] = useState(null);
  const fileRef = useRef(null);

  const salvar = () => {
    const l = salvarNaBiblioteca(proj);
    if (l) { setLista(l); setMsg({ ok: true, t: `"${proj.nome}" salvo na biblioteca.` }); }
    else setMsg({ ok: false, t: 'Não consegui salvar (memória do navegador cheia). Faça um backup em arquivo.' });
  };
  const abrir = (p) => {
    if (!confirm(`Abrir "${p.nome}"? O projeto aberto agora continua salvo só se você tiver clicado em "Salvar na biblioteca".`)) return;
    setProj({ ...migrar(p), machine: carregarMaquina() });
    irPara('mesa');
  };
  const remover = (nome) => { if (confirm(`Apagar "${nome}" da biblioteca? Isso não tem volta, a não ser por um backup.`)) setLista(removerDaBiblioteca(nome)); };
  const novo = () => { if (confirm('Começar um projeto novo? Salve o atual na biblioteca antes, se quiser guardá-lo.')) { setProj(novoProjeto()); irPara('pecas'); } };

  const restaurar = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const r = restaurarBackup(JSON.parse(await f.text()));
      setLista(biblioteca());
      setProj({ ...carregarAtual(), machine: carregarMaquina() });
      setMsg({ ok: true, t: `Backup restaurado. ${r.projetos} projeto(s) novo(s) entraram na biblioteca; nada que já existia foi apagado.` });
    } catch (err) { setMsg({ ok: false, t: err.message.includes('JSON') ? 'Arquivo inválido: não é um backup do Pesponto Borges.' : err.message }); }
  };

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="card space-y-2">
        <div className="font-semibold">Projeto aberto: {proj.nome}</div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-p" onClick={salvar}>Salvar na biblioteca</button>
          <button className="btn" onClick={novo}>Novo projeto</button>
        </div>
        <p className="text-xs text-slate-500">O projeto aberto é guardado sozinho neste aparelho a cada mudança. A biblioteca guarda vários projetos com nome.</p>
        {msg && <div className={`rounded-md p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-900' : 'bg-red-50 text-red-800'}`}>{msg.t}</div>}
        <div className="pt-2 font-semibold">Biblioteca ({lista.length})</div>
        {!lista.length && <div className="text-sm text-slate-500">Vazia.</div>}
        <ul className="divide-y divide-slate-200">
          {lista.map((p) => (
            <li key={p.nome} className="flex items-center gap-2 py-2 text-sm">
              <div className="flex-1"><div className="font-semibold">{p.nome}</div><div className="text-xs text-slate-500">programa {p.numero} · {p.pieces?.length || 0} peça(s) · salvo {p.salvo ? new Date(p.salvo).toLocaleString('pt-BR') : ''}</div></div>
              <button className="btn" onClick={() => abrir(p)}>Abrir</button>
              <button className="btn text-red-700" onClick={() => remover(p.nome)}>Apagar</button>
            </li>
          ))}
        </ul>
      </div>
      <div className="card space-y-2">
        <div className="font-semibold">Backup</div>
        <p className="text-sm text-slate-600">Os dados ficam no navegador deste aparelho. Se limpar o navegador ou trocar de computador, eles não vão junto. Faça backup em arquivo com frequência e guarde no Drive ou no pendrive.</p>
        <button className="btn-p w-full" onClick={() => baixar(`pesponto_backup_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(backupCompleto(), null, 1), 'application/json')}>Baixar backup completo</button>
        <button className="btn w-full" onClick={() => fileRef.current.click()}>Restaurar backup</button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={restaurar} />
        <p className="text-xs text-slate-500">Restaurar junta o backup com o que já existe. Nenhum projeto da biblioteca é apagado.</p>
      </div>
    </div>
  );
}
