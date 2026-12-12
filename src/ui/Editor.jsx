import React, { useEffect, useMemo, useRef, useState } from 'react';
import { placedWindow, placaDaMaquina } from '../core/program.js';
import { ajustesPainel } from '../core/painel.js';
import { descreverEdicao } from '../core/edicao.js';
import { uid } from '../core/samples.js';

// Editor de pontos: anda ponto a ponto como no painel, marca um trecho e muda velocidade, deixa de costurar ou move.
// Feito para o computador (roda do mouse = zoom, arrastar = mover a vista, Shift+clique = marcar trecho);
// no celular funciona com os botões.

const COR_NORMAL = '#1d4ed8', COR_VEL = '#ea580c', COR_SUG = '#dc2626', COR_SEL = '#7c3aed';
const fmt1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');

export default function Editor({ proj, setProj, programa, irPara }) {
  const m = proj.machine;
  const edicoes = proj.edicoes || [];
  const svgRef = useRef(null);
  const [g, setG] = useState(0);              // ponto atual (número geral, a partir de 0)
  const [ancora, setAncora] = useState(null); // início do trecho marcado
  const [vista, setVista] = useState(null);   // {x, y, w, h} em mm (Y da tela, para baixo)
  const [vel, setVel] = useState(m.velLenta || 1200);
  const [mov, setMov] = useState({ dx: 0, dy: 0 });
  const [arremate, setArremate] = useState(true);
  const [sim, setSim] = useState({ on: false, vel: 2 });
  const [msg, setMsg] = useState(null);
  const arrasto = useRef(null);

  const order = programa.order || [];
  const ajustes = useMemo(() => ajustesPainel(programa, m), [programa, m]);
  const byId = useMemo(() => Object.fromEntries(proj.pieces.map((p) => [p.id, p])), [proj.pieces]);
  const fy = (y) => m.areaY - y; // mesa (Y para o fundo) -> tela (Y para baixo)

  // lista corrida de todos os pontos, na ordem em que a máquina costura
  const P = useMemo(() => {
    const out = [];
    order.forEach((q, k) => q.stitches.forEach((p, i) => out.push({ k, i, x: p[0], y: p[1] })));
    return out;
  }, [order]);
  const inicioParte = useMemo(() => { const r = []; let s = 0; order.forEach((q) => { r.push(s); s += q.stitches.length; }); return r; }, [order]);
  const total = P.length;
  const cur = Math.min(g, Math.max(0, total - 1));
  const pt = P[cur];
  const q = pt ? order[pt.k] : null;

  useEffect(() => { if (g > total - 1) setG(Math.max(0, total - 1)); if (ancora !== null && ancora > total - 1) setAncora(null); }, [total]);

  // vista inicial: a área toda da máquina
  // a vista tem sempre o mesmo formato da área de desenho (assim o clique cai exatamente no ponto)
  const proporcao = () => { const r = svgRef.current?.getBoundingClientRect(); return r && r.width > 0 ? r.height / r.width : (m.areaY + 20) / (m.areaX + 20); };
  // enquadra: só as costuras e a origem ("Ver tudo") ou a área inteira da máquina
  const enquadrar = (x0, y0, x1, y1) => {
    const pad = 8, k = proporcao();
    let w = x1 - x0 + 2 * pad, h = w * k;
    if (h < y1 - y0 + 2 * pad) { h = y1 - y0 + 2 * pad; w = h / k; }
    setVista({ x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h });
  };
  const vistaArea = () => enquadrar(0, 0, m.areaX, m.areaY);
  const vistaTudo = () => {
    if (!P.length) return vistaArea();
    let x0 = m.origemX, x1 = m.origemX, y0 = fy(m.origemY), y1 = y0;
    for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, fy(p.y)); y1 = Math.max(y1, fy(p.y)); }
    enquadrar(x0 - 5, y0 - 5, x1 + 5, y1 + 5);
  };
  useEffect(() => { if (!vista) vistaTudo(); }, [total > 0]);
  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setVista((v) => { if (!v) return v; const h = v.w * proporcao(); return Math.abs(h - v.h) < 1e-6 ? v : { ...v, y: v.y + v.h / 2 - h / 2, h }; }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [total > 0]);
  const vb = vista || { x: -10, y: -10, w: m.areaX + 20, h: m.areaY + 20 };
  const esc = vb.w / 900; // mm por pixel aproximado (para espessuras)

  // ---- velocidade e sugestões de cada ponto
  const velDe = (k, i) => order[k]?.vel?.[i] || null;
  const sugDe = (k, i) => (ajustes[k]?.lentos || []).find((t) => !t.manual && i + 1 >= t.de && i + 1 <= t.ate);

  // ---- trecho marcado -> índices na costura original
  const sel = ancora === null ? null : [Math.min(ancora, cur), Math.max(ancora, cur)];
  const alvo = useMemo(() => {
    const [a, b] = sel || [cur, cur];
    const pa = P[a], pb = P[b];
    if (!pa || !pb) return null;
    const qa = order[pa.k], qb = order[pb.k];
    if (qa.inst.id !== qb.inst.id || qa.idx !== qb.idx) return { erro: 'O trecho marcado passa de uma costura para outra. Marque início e fim na mesma costura.' };
    const oa = qa.orig?.[pa.i] ?? pa.i, ob = qb.orig?.[pb.i] ?? pb.i;
    return { inst: qa.inst.id, costura: qa.idx, n: qa.nOrig ?? qa.stitches.length, de: Math.min(oa, ob), ate: Math.max(oa, ob), rotulo: qa.inst.rotulo };
  }, [sel?.[0], sel?.[1], cur, P, order]);

  const atual = (e) => order.some((q2) => q2.inst.id === e.inst && q2.idx === e.costura && (q2.nOrig ?? q2.stitches.length) === e.n);
  const salvarEdicoes = (lista) => setProj({ ...proj, edicoes: lista });
  const aplicar = (tipo, extra) => {
    if (!alvo || alvo.erro) return;
    const { rotulo, ...base } = alvo;
    let lista = edicoes.slice();
    const ult = lista[lista.length - 1];
    // movimentos seguidos no mesmo trecho viram um só (setinhas)
    if (tipo === 'mover' && ult && ult.tipo === 'mover' && ult.inst === base.inst && ult.costura === base.costura && ult.de === base.de && ult.ate === base.ate) {
      lista[lista.length - 1] = { ...ult, dx: Math.round((ult.dx + extra.dx) * 100) / 100, dy: Math.round((ult.dy + extra.dy) * 100) / 100 };
    } else lista.push({ id: uid('e'), ...base, tipo, ...extra });
    salvarEdicoes(lista);
    setMsg({ ok: true, t: `Peça ${rotulo}: ${descreverEdicao({ ...base, tipo, ...extra })}.` });
    if (tipo === 'pular') setAncora(null);
  };
  const apagar = (id) => salvarEdicoes(edicoes.filter((e) => e.id !== id));
  const irParaEdicao = (e) => {
    // acha o ponto da edição no programa (primeira parte da costura que contém o ponto "de")
    for (let k = 0; k < order.length; k++) {
      const q2 = order[k];
      if (q2.inst.id !== e.inst || q2.idx !== e.costura) continue;
      const ia = q2.orig ? q2.orig.indexOf(e.de) : e.de, ib = q2.orig ? q2.orig.lastIndexOf(e.ate) : e.ate;
      if (ia >= 0) { setAncora(inicioParte[k] + ia); setG(inicioParte[k] + (ib >= 0 ? ib : ia)); centrar(inicioParte[k] + ia); return; }
    }
  };

  // ---- navegação
  const ir = (n) => setG(Math.max(0, Math.min(total - 1, n)));
  const parteAnt = () => { if (!pt) return; ir(pt.i > 0 ? inicioParte[pt.k] : inicioParte[Math.max(0, pt.k - 1)]); };
  const parteProx = () => { if (!pt) return; ir(pt.k + 1 < order.length ? inicioParte[pt.k + 1] : total - 1); };
  const centrar = (n = cur) => { const p = P[n]; if (!p) return; setVista((v) => ({ ...v, x: p.x - v.w / 2, y: fy(p.y) - v.h / 2 })); };

  // simulação: o ponto atual anda sozinho
  useEffect(() => {
    if (!sim.on) return;
    const t = setInterval(() => setG((v) => { const n = v + sim.vel; if (n >= total - 1) { setSim((s) => ({ ...s, on: false })); return total - 1; } return n; }), 40);
    return () => clearInterval(t);
  }, [sim.on, sim.vel, total]);

  // teclado (só quando não está digitando num campo)
  useEffect(() => {
    const h = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (k === 'ArrowRight') { ir(cur + (e.shiftKey ? 10 : 1)); e.preventDefault(); }
      else if (k === 'ArrowLeft') { ir(cur - (e.shiftKey ? 10 : 1)); e.preventDefault(); }
      else if (k === 'PageDown') { parteProx(); e.preventDefault(); }
      else if (k === 'PageUp') { parteAnt(); e.preventDefault(); }
      else if (k === 'Home') { ir(0); e.preventDefault(); }
      else if (k === 'End') { ir(total - 1); e.preventDefault(); }
      else if (k === 'i' || k === 'I') setAncora(cur);
      else if (k === 'Escape') setAncora(null);
      else if (k === 'c' || k === 'C') centrar();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  // ---- mouse: roda = zoom no ponto do mouse; arrastar = mover a vista; clique = escolher ponto
  const noSvg = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    return [vb.x + ((e.clientX - r.left) / r.width) * vb.w, vb.y + ((e.clientY - r.top) / r.height) * vb.h];
  };
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const roda = (e) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const f = Math.exp(Math.sign(e.deltaY) * 0.15);
      setVista((v) => {
        const mx = v.x + ((e.clientX - r.left) / r.width) * v.w, my = v.y + ((e.clientY - r.top) / r.height) * v.h;
        const w = Math.max(4, Math.min(m.areaX * 3, v.w * f)), h = (w * v.h) / v.w;
        return { x: mx - ((mx - v.x) * w) / v.w, y: my - ((my - v.y) * h) / v.h, w, h };
      });
    };
    el.addEventListener('wheel', roda, { passive: false });
    return () => el.removeEventListener('wheel', roda);
  }, [vista !== null, m.areaX]);
  const zoom = (f) => setVista((v) => { const cx = v.x + v.w / 2, cy = v.y + v.h / 2, w = Math.max(4, v.w * f), h = (w * v.h) / v.w; return { x: cx - w / 2, y: cy - h / 2, w, h }; });

  const baixo = (e) => { arrasto.current = { x: e.clientX, y: e.clientY, v: vb, mexeu: false }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = (e) => {
    const a = arrasto.current; if (!a) return;
    const dxp = e.clientX - a.x, dyp = e.clientY - a.y;
    if (!a.mexeu && Math.hypot(dxp, dyp) < 4) return;
    a.mexeu = true;
    const r = svgRef.current.getBoundingClientRect();
    setVista({ ...a.v, x: a.v.x - (dxp / r.width) * a.v.w, y: a.v.y - (dyp / r.height) * a.v.h });
  };
  const cima = (e) => {
    const a = arrasto.current; arrasto.current = null;
    if (!a || a.mexeu || !total) return;
    const [mx, my] = noSvg(e);
    let best = -1, bd = Infinity;
    P.forEach((p, n) => { const d = (p.x - mx) ** 2 + (fy(p.y) - my) ** 2; if (d < bd) { bd = d; best = n; } });
    if (best < 0 || Math.sqrt(bd) > vb.w / 25) return;
    if (e.shiftKey) { if (ancora === null) setAncora(cur); setG(best); } else setG(best);
  };

  // ---- desenho
  const caminho = (pts) => (pts.length ? 'M' + pts.map(([x, y]) => `${x.toFixed(2)} ${fy(y).toFixed(2)}`).join('L') : '');
  const desenho = useMemo(() => {
    const els = [];
    order.forEach((q2, k) => {
      // trechos com a mesma velocidade viram um traço só (o trecho até o ponto j tem a velocidade do ponto j)
      const n = q2.stitches.length, vv = (j) => q2.vel?.[j] || null;
      let ini = 0;
      for (let j = 1; j < n; j++) {
        if (j + 1 < n && vv(j + 1) === vv(j)) continue;
        els.push({ k, d: caminho(q2.stitches.slice(ini, j + 1)), cor: vv(j) ? COR_VEL : COR_NORMAL, larg: vv(j) ? 2.2 : 1.3 });
        ini = j;
      }
    });
    const sug = [];
    ajustes.forEach((a, k) => a.lentos.filter((t) => !t.manual).forEach((t) => sug.push(caminho(order[k].stitches.slice(t.de - 1, t.ate)))));
    const saltos = [];
    let ant = [m.origemX, m.origemY];
    order.forEach((q2) => { saltos.push(`M${ant[0]} ${fy(ant[1])}L${q2.stitches[0][0]} ${fy(q2.stitches[0][1])}`); ant = q2.stitches[q2.stitches.length - 1]; });
    // pontos movidos no editor
    const movidos = [];
    order.forEach((q2) => q2.stitches.forEach((p, i) => { if (q2.movidos?.includes(q2.orig?.[i])) movidos.push(p); }));
    return { els, sug, saltos: saltos.join(''), movidos };
  }, [order, ajustes]);

  const visiveis = useMemo(() => (vb.w > 140 ? [] : P.filter((p) => p.x > vb.x && p.x < vb.x + vb.w && fy(p.y) > vb.y && fy(p.y) < vb.y + vb.h)).slice(0, 4000), [P, vb.x, vb.y, vb.w, vb.h]);

  const pl = placaDaMaquina(m);
  const nAtivas = edicoes.filter(atual).length;

  if (!total) {
    return (
      <div className="card space-y-2">
        <div className="font-semibold">Editar pontos</div>
        <p className="text-sm text-slate-600">Ainda não há costura na mesa. Coloque peças na mesa e defina a costura; depois volte aqui para ajustar ponto a ponto.</p>
        <button className="btn-p" onClick={() => irPara('mesa')}>Ir para a Mesa</button>
      </div>
    );
  }

  const vAtual = velDe(pt.k, pt.i), sAtual = sugDe(pt.k, pt.i);
  const rel = (v, o) => fmt1(v - o);

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_360px]">
      <div className="card p-2">
        <div className="mb-1 flex flex-wrap items-center gap-1 text-sm">
          <button className="btn" onClick={() => zoom(0.7)} title="Aproximar (ou roda do mouse)">＋</button>
          <button className="btn" onClick={() => zoom(1 / 0.7)} title="Afastar">－</button>
          <button className="btn" onClick={vistaTudo} title="Costuras e origem">Ver tudo</button>
          <button className="btn" onClick={vistaArea}>Área da máquina</button>
          <button className="btn" onClick={() => centrar()} title="Tecla C">Centrar no ponto</button>
          <span className="ml-auto text-xs text-slate-500">largura da vista: {Math.round(vb.w)} mm</span>
        </div>
        <svg ref={svgRef} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="none"
          className="h-[55vh] w-full cursor-crosshair touch-none select-none rounded-md border border-slate-300 bg-slate-50 lg:h-[62vh]"
          onPointerDown={baixo} onPointerMove={move} onPointerUp={cima}>
          <rect x={0} y={0} width={m.areaX} height={m.areaY} fill="#fff" stroke="#94a3b8" strokeWidth={esc} />
          {pl.cadastrada && <rect x={pl.x0} y={fy(pl.y1)} width={pl.largura} height={pl.altura} fill="none" stroke="#64748b" strokeDasharray={`${4 * esc} ${3 * esc}`} strokeWidth={esc} />}
          {proj.layout.map((inst) => byId[inst.pieceId] && placedWindow(byId[inst.pieceId], inst).map((j, n) => (
            <path key={inst.id + n} d={caminho(j) + 'Z'} fill="#fef3c7" stroke="#b45309" strokeWidth={esc} />)))}
          <path d={desenho.saltos} stroke="#94a3b8" strokeWidth={esc} strokeDasharray={`${3 * esc} ${3 * esc}`} fill="none" />
          {desenho.sug.map((d, n) => <path key={'s' + n} d={d} stroke={COR_SUG} strokeWidth={6 * esc} opacity={0.25} fill="none" strokeLinecap="round" />)}
          {desenho.els.map((e, n) => <path key={n} d={e.d} stroke={e.cor} strokeWidth={e.larg * esc} fill="none" opacity={e.k === pt.k ? 1 : 0.75} strokeLinejoin="round" />)}
          {sel && <path d={caminho(P.slice(sel[0], sel[1] + 1).map((p) => [p.x, p.y]))} stroke={COR_SEL} strokeWidth={7 * esc} opacity={0.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
          {visiveis.map((p, n) => <circle key={'v' + n} cx={p.x} cy={fy(p.y)} r={2.2 * esc} fill={velDe(p.k, p.i) ? COR_VEL : COR_NORMAL} />)}
          {desenho.movidos.map((p, n) => <rect key={'m' + n} x={p[0] - 3 * esc} y={fy(p[1]) - 3 * esc} width={6 * esc} height={6 * esc} fill="none" stroke="#9333ea" strokeWidth={1.5 * esc} />)}
          {order.map((q2, k) => <g key={'n' + k}><circle cx={q2.stitches[0][0]} cy={fy(q2.stitches[0][1])} r={7 * esc} fill="#16a34a" /><text x={q2.stitches[0][0]} y={fy(q2.stitches[0][1]) + 3.5 * esc} fontSize={10 * esc} fill="#fff" textAnchor="middle">{k + 1}</text></g>)}
          <path d={`M${m.origemX - 8 * esc} ${fy(m.origemY)}H${m.origemX + 8 * esc}M${m.origemX} ${fy(m.origemY) - 8 * esc}V${fy(m.origemY) + 8 * esc}`} stroke="#dc2626" strokeWidth={1.5 * esc} />
          <circle cx={pt.x} cy={fy(pt.y)} r={9 * esc} fill="none" stroke="#dc2626" strokeWidth={2 * esc} />
          <path d={`M${pt.x - 14 * esc} ${fy(pt.y)}H${pt.x + 14 * esc}M${pt.x} ${fy(pt.y) - 14 * esc}V${fy(pt.y) + 14 * esc}`} stroke="#dc2626" strokeWidth={esc} />
        </svg>
        <div className="mt-1 text-xs text-slate-500">
          <span style={{ color: COR_NORMAL }}>■</span> costura · <span style={{ color: COR_VEL }}>■</span> velocidade definida por você · <span style={{ color: COR_SUG, opacity: 0.5 }}>■</span> sugestão de ir devagar (cantos e curvas) · <span style={{ color: '#9333ea' }}>□</span> ponto movido · tracejado = salto · número verde = ordem das costuras · cruz vermelha = ponto atual.
          <span className="hidden lg:inline"> Roda do mouse = zoom; arrastar = mover a vista; clique = escolher ponto; <b>Shift+clique</b> = marcar trecho. Teclas: ← → (Shift = 10), PageUp/PageDown = costura, Home/End = primeiro/último, I = início do trecho, Esc = desmarcar, C = centrar.</span>
        </div>
      </div>

      <div className="space-y-3 text-sm">
        <div className="card space-y-2">
          <div className="font-semibold">Ponto atual (como no painel)</div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
            <div>Costura <b>{pt.k + 1}</b> de {order.length}</div><div>Peça <b>{q.inst.rotulo}</b></div>
            <div>Ponto <b>{pt.i + 1}</b> de {q.stitches.length}</div><div className="text-slate-500">geral {cur + 1} de {total}</div>
            <div>X {rel(pt.x, m.origemX)} mm</div><div>Y {rel(pt.y, m.origemY)} mm</div>
            <div className="col-span-2">Velocidade: {vAtual ? <b style={{ color: COR_VEL }}>{vAtual} (definida por você)</b> : sAtual ? <span>normal · <span style={{ color: COR_SUG }}>sugerido {sAtual.vel} ({sAtual.motivo})</span></span> : 'normal (a do painel)'}</div>
          </div>
          <div className="text-xs text-slate-500">X e Y contados da origem da máquina, como o painel mostra.</div>
          <div className="grid grid-cols-6 gap-1">
            <button className="btn px-1" onClick={parteAnt} title="Costura anterior (PageUp)">⏮</button>
            <button className="btn px-1" onClick={() => ir(cur - 10)} title="Volta 10 (Shift+←)">−10</button>
            <button className="btn px-1" onClick={() => ir(cur - 1)} title="Volta 1 (←)">◀</button>
            <button className="btn px-1" onClick={() => ir(cur + 1)} title="Avança 1 (→)">▶</button>
            <button className="btn px-1" onClick={() => ir(cur + 10)} title="Avança 10 (Shift+→)">+10</button>
            <button className="btn px-1" onClick={parteProx} title="Próxima costura (PageDown)">⏭</button>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <label className="flex items-center gap-1">Ir para o ponto geral <input type="number" min={1} max={total} className="w-20 rounded border border-slate-300 px-1 py-1" value={cur + 1} onChange={(e) => ir((+e.target.value || 1) - 1)} /></label>
            <button className={sim.on ? 'btn-p' : 'btn'} onClick={() => { if (!sim.on && cur >= total - 1) setG(0); setSim((s) => ({ ...s, on: !s.on })); }}>{sim.on ? '❚❚ Parar' : '▶ Simular'}</button>
            <select className="rounded border border-slate-300 px-1 py-1" value={sim.vel} onChange={(e) => setSim((s) => ({ ...s, vel: +e.target.value }))} title="Velocidade da simulação">
              <option value={1}>devagar</option><option value={2}>normal</option><option value={6}>rápida</option>
            </select>
          </div>
        </div>

        <div className="card space-y-2">
          <div className="font-semibold">Trecho</div>
          <div>{sel ? <>Marcado: pontos gerais <b>{sel[0] + 1}</b> a <b>{sel[1] + 1}</b> ({sel[1] - sel[0] + 1} pontos)</> : <>Sem trecho marcado: as ações valem só para o <b>ponto atual</b>.</>}</div>
          <div className="flex flex-wrap gap-1">
            <button className="btn" onClick={() => setAncora(cur)} title="Tecla I">Marcar início aqui</button>
            <button className="btn" disabled={ancora === null} onClick={() => setAncora(null)} title="Esc">Desmarcar</button>
          </div>
          <div className="text-xs text-slate-500">Marque o início, ande até o fim (setas ou clique) e o trecho fica entre os dois. No computador: Shift+clique.</div>
          {alvo?.erro && <div className="rounded bg-amber-50 p-1 text-amber-900">{alvo.erro}</div>}
          {alvo && !alvo.erro && <>
            <div className="border-t border-slate-200 pt-2">
              <div className="font-semibold">Velocidade</div>
              <div className="flex flex-wrap items-center gap-1">
                <input type="number" min={200} max={2700} step={100} className="w-24 rounded border border-slate-300 px-1 py-1" value={vel} onChange={(e) => setVel(+e.target.value)} /> pontos/min
                <button className="btn-p" disabled={!(vel >= 200 && vel <= 2700)} onClick={() => aplicar('vel', { vel: Math.round(vel) })}>Aplicar</button>
                <button className="btn" onClick={() => aplicar('vel', { vel: null })}>Normal</button>
              </div>
              <div className="text-xs text-slate-500">O DST não leva velocidade: ela entra na lista "Ajustes para fazer no painel" e na ficha, com o número dos pontos. O painel aceita de 200 a 2700.</div>
            </div>
            <div className="border-t border-slate-200 pt-2">
              <div className="font-semibold">Não costurar</div>
              <label className="flex items-center gap-1"><input type="checkbox" checked={arremate} onChange={(e) => setArremate(e.target.checked)} /> fazer arremate nas pontas novas</label>
              <button className="btn mt-1" onClick={() => aplicar('pular', { arremate })}>{sel ? 'Não costurar este trecho' : 'Tirar este ponto'}</button>
              <div className="text-xs text-slate-500">A máquina costura até o início do trecho, corta a linha, salta e volta a costurar no fim. Sem arremate a linha pode soltar.</div>
            </div>
            <div className="border-t border-slate-200 pt-2">
              <div className="font-semibold">Mover {sel ? 'o trecho' : 'o ponto'}</div>
              <div className="flex items-center gap-1">
                <button className="btn px-2" onClick={() => aplicar('mover', { dx: -0.5, dy: 0 })} title="0,5 mm para a esquerda">←</button>
                <button className="btn px-2" onClick={() => aplicar('mover', { dx: 0, dy: 0.5 })} title="0,5 mm para o fundo">↑</button>
                <button className="btn px-2" onClick={() => aplicar('mover', { dx: 0, dy: -0.5 })} title="0,5 mm para a frente">↓</button>
                <button className="btn px-2" onClick={() => aplicar('mover', { dx: 0.5, dy: 0 })} title="0,5 mm para a direita">→</button>
                <span className="text-xs text-slate-500">0,5 mm por toque</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1">
                X <input type="number" step={0.1} className="w-16 rounded border border-slate-300 px-1 py-1" value={mov.dx} onChange={(e) => setMov({ ...mov, dx: +e.target.value })} />
                Y <input type="number" step={0.1} className="w-16 rounded border border-slate-300 px-1 py-1" value={mov.dy} onChange={(e) => setMov({ ...mov, dy: +e.target.value })} /> mm
                <button className="btn" disabled={!mov.dx && !mov.dy} onClick={() => aplicar('mover', { dx: mov.dx, dy: mov.dy })}>Mover</button>
              </div>
              <div className="text-xs text-slate-500">Y positivo = para o fundo (longe do operador). Se o ponto ficar perto da borda do gabarito, o programa avisa e não deixa gerar o DST.</div>
            </div>
          </>}
          {msg && <div className={`rounded p-1 ${msg.ok ? 'bg-green-50 text-green-900' : 'bg-red-50 text-red-900'}`}>{msg.t}</div>}
        </div>

        <div className="card space-y-1">
          <div className="flex items-center justify-between"><div className="font-semibold">Edições ({nAtivas}{edicoes.length > nAtivas ? ` + ${edicoes.length - nAtivas} desatualizada(s)` : ''})</div>
            {edicoes.length > 0 && <button className="text-xs underline" onClick={() => { if (window.confirm('Apagar todas as edições de pontos deste projeto? (dá para desfazer com o botão Desfazer)')) salvarEdicoes([]); }}>Apagar todas</button>}</div>
          {!edicoes.length && <div className="text-slate-500">Nenhuma ainda. Tudo que você mudar aqui aparece nesta lista e pode ser apagado a qualquer hora.</div>}
          <ul className="space-y-1">{edicoes.map((e) => {
            const ok = atual(e);
            const rot = proj.layout.find((l) => l.id === e.inst)?.rotulo || '?';
            return (
              <li key={e.id} className={`flex items-start gap-1 rounded p-1 ${ok ? 'bg-slate-50' : 'bg-amber-50 text-amber-900'}`}>
                <button className="flex-1 text-left" onClick={() => ok && irParaEdicao(e)} title={ok ? 'Mostrar no desenho' : ''}>
                  Peça {rot}, costura {e.costura + 1} da peça: {descreverEdicao(e)}{!ok && ' — desatualizada (a costura mudou depois): não está valendo'}
                </button>
                <button className="text-xs text-red-700 underline" onClick={() => apagar(e.id)}>apagar</button>
              </li>);
          })}</ul>
        </div>
        <div className="rounded-md bg-slate-50 p-2 text-xs text-slate-600">
          Os números dos pontos são contados por costura, a partir de 1 (a primeira descida da agulha depois do salto), iguais aos da lista "Ajustes para fazer no painel". Se mudar a peça ou a costura depois, as edições daquela costura ficam desatualizadas e param de valer; o aviso aparece aqui e no Exportar.
        </div>
      </div>
    </div>
  );
}
