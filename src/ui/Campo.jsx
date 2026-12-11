import React from 'react';

// Campo com explicação ao lado (o Lucas pediu: todo parâmetro com descrição)
export function Num({ rotulo, desc, valor, onChange, step = 0.1, min, max, unid }) {
  return (
    <label className="campo block text-sm">
      <span className="font-semibold text-slate-800">{rotulo}{unid ? ` (${unid})` : ''}</span>
      <input type="number" step={step} min={min} max={max} value={valor ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : +e.target.value)} />
      {desc && <span className="mt-0.5 block text-xs text-slate-500">{desc}</span>}
    </label>
  );
}

export function Sel({ rotulo, desc, valor, onChange, opcoes }) {
  return (
    <label className="campo block text-sm">
      <span className="font-semibold text-slate-800">{rotulo}</span>
      <select value={valor} onChange={(e) => onChange(e.target.value)}>
        {opcoes.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
      </select>
      {desc && <span className="mt-0.5 block text-xs text-slate-500">{desc}</span>}
    </label>
  );
}

export function Check({ rotulo, desc, valor, onChange }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1 h-4 w-4" checked={!!valor} onChange={(e) => onChange(e.target.checked)} />
      <span><span className="font-semibold text-slate-800">{rotulo}</span>{desc && <span className="block text-xs text-slate-500">{desc}</span>}</span>
    </label>
  );
}
