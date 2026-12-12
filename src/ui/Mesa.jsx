import React, { useEffect, useMemo, useRef, useState } from 'react';
import { transformPts, bbox } from '../core/geom.js';
import { seamPaths } from '../core/stitches.js';
import { placedWindow, placaDaMaquina, areaUtil } from '../core/program.js';
import { autoNest } from '../core/nest.js';
import { uid } from '../core/samples.js';

const PAD = 14;
const d = (pts, closed) => pts.length ? 'M' + pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L') + (closed ? 'Z' : '') : '';

function proximoRotulo(layout, lado) {
  const n = layout.filter((l) => l.rotulo?.endsWith(lado)).length + 1;
  return `${n}${lado}`;
}

export default function Mesa({ proj, setProj, programa, irPara }) {
  const m = proj.machine;
  const gRef = useRef(null);
  const [sel, setSel] = useState(null);
  const [pecaAdd, setPecaAdd] = useState(proj.pieces[0]?.id || '');
  const [msg, setMsg] = useState('');
  const [sim, setSim] = useState({ on: false, i: 0, vel: 4 });
  const drag = useRef(null);
  const byId = useMemo(() => Object.fromEntries(proj.pieces.map((p) => [p.id, p])), [proj.pieces]);

  useEffect(() => { if (!byId[pecaAdd] && proj.pieces[0]) setPecaAdd(proj.pieces[0].id); }, [proj.pieces]);

  const geo = useMemo(() => proj.layout.map((inst) => {
    const pc = byId[inst.pieceId];
    if (!pc) return null;
    return {
      inst,
      contour: transformPts(pc.contour, inst),
      janela: placedWindow(pc, inst),
      costuras: seamPaths(pc).map((q) => ({ pts: transformPts(q.pts, inst), closed: q.closed })),
    };
  }).filter(Boolean), [proj.layout, byId]);

  // ---- simulação: caminho completo na mesa
  const trilha = useMemo(() => {
    const out = [];
    for (const c of programa.cmds) {
      if (c.t === 'stitch' || c.t === 'jump') out.push({ t: c.t, x: c.x + m.origemX, y: c.y + m.origemY });
      else if (c.t === 'trim') out.push({ t: 'trim' });
    }
    return out;
  }, [programa, m.origemX, m.origemY]);
  const totalPontos = trilha.length;

  useEffect(() => {
    if (!sim.on) return;
    let raf;
    const tick = () => {
      setSim((s) => {
        if (!s.on) return s;
        const i = Math.min(totalPontos, s.i + s.vel);
        return { ...s, i, on: i < totalPontos };
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sim.on, totalPontos]);

  const simPath = useMemo(() => {
    let s = '', saltos = '', last = [m.origemX, m.origemY], cortes = 0, pontos = 0;
    for (let k = 0; k < Math.min(sim.i, totalPontos); k++) {
      const p = trilha[k];
      if (p.t === 'trim') { cortes++; continue; }
      if (p.t === 'jump') { saltos += `M${last[0]} ${last[1]}L${p.x} ${p.y}`; s += `M${p.x} ${p.y}`; }
      else { s += `L${p.x} ${p.y}`; pontos++; }
      last = [p.x, p.y];
    }
    return { s, saltos, agulha: last, cortes, pontos };
  }, [sim.i, trilha]);

  // ---- arrastar
  const local = (e) => {
    const pt = gRef.current.ownerSVGElement.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const r = pt.matrixTransform(gRef.current.getScreenCTM().inverse());
    return [r.x, r.y];
  };
  const onDown = (e, inst) => {
    e.stopPropagation();
    setSel(inst.id);
    setSim((s) => ({ ...s, on: false, i: 0 }));
    const [x, y] = local(e);
    drag.current = { id: inst.id, dx: x - inst.x, dy: y - inst.y };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current) return;
    const [x, y] = local(e);
    const { id, dx, dy } = drag.current;
    setProj((p) => ({ ...p, layout: p.layout.map((l) => (l.id === id ? { ...l, x: Math.round((x - dx) * 2) / 2, y: Math.round((y - dy) * 2) / 2 } : l)) }));
  };
  const onUp = () => { drag.current = null; };

  const upd = (id, ch) => setProj((p) => ({ ...p, layout: p.layout.map((l) => (l.id === id ? { ...l, ...ch } : l)) }));
  const selInst = proj.layout.find((l) => l.id === sel);

  const adicionar = (par) => {
    const pc = byId[pecaAdd];
    if (!pc) return;
    const novos = [{ id: uid('i'), pieceId: pc.id, x: m.areaX / 2, y: m.areaY / 2, rot: 0, mirror: false, rotulo: proximoRotulo(proj.layout, 'E') }];
    if (par) novos.push({ id: uid('i'), pieceId: pc.id, x: m.areaX / 2 + 10, y: m.areaY / 2 + 10, rot: 0, mirror: true, rotulo: proximoRotulo(proj.layout, 'D') });
    const layout = [...proj.layout, ...novos];
    organizar(layout);
  };

  const organizar = (layout = proj.layout) => {
    const items = layout.map((l) => ({ piece: byId[l.pieceId], mirror: l.mirror, rotulo: l.rotulo, id: l.id })).filter((x) => x.piece);
    const r = autoNest(items, m);
    const pos = Object.fromEntries(r.posicoes.map((p, i) => [p.rotulo + '|' + i, p]));
    const placedIds = new Set();
    const nova = [];
    r.posicoes.forEach((p) => {
      const it = items.find((x) => x.rotulo === p.rotulo && !placedIds.has(x.id));
      placedIds.add(it.id);
      nova.push({ ...layout.find((l) => l.id === it.id), x: p.x, y: p.y, rot: p.rot });
    });
    const sobra = layout.filter((l) => !placedIds.has(l.id));
    setProj((p) => ({ ...p, layout: [...nova, ...sobra.map((l, k) => ({ ...l, x: m.areaX + 40, y: 20 + k * 30 }))] }));
    setMsg(r.sobra.length ? `Não couberam ${r.sobra.length} peça(s). Elas ficaram fora da mesa, à direita: remova ou diminua a quantidade.` : `Organizado: ${r.posicoes.length} peça(s) dentro da área.`);
    void pos;
  };

  const preencher = () => {
    const pc = byId[pecaAdd];
    if (!pc) return;
    let layout = [];
    for (let n = 1; n <= 20; n++) {
      const tent = [...layout,
        { id: uid('i'), pieceId: pc.id, x: 0, y: 0, rot: 0, mirror: false, rotulo: `${n}E` },
        { id: uid('i'), pieceId: pc.id, x: 0, y: 0, rot: 0, mirror: true, rotulo: `${n}D` }];
      const r = autoNest(tent.map((l) => ({ piece: pc, mirror: l.mirror, rotulo: l.rotulo })), m);
      if (r.sobra.length) break;
      layout = tent.map((l, i) => ({ ...l, x: r.posicoes[i].x, y: r.posicoes[i].y, rot: r.posicoes[i].rot }));
    }
    setProj((p) => ({ ...p, layout }));
    setMsg(layout.length ? `Cabem ${layout.length / 2} par(es) de "${pc.nome}" na área.` : 'Nem um par coube na área. Confira o tamanho da peça e da área.');
  };

  if (!proj.pieces.length) {
    return (
      <div className="card text-center">
        <p className="mb-3 text-slate-700">Ainda não há peças neste projeto. Comece cadastrando a peça (desenho DXF ou exemplo).</p>
        <button className="btn-p" onClick={() => irPara('pecas')}>Cadastrar peça</button>
      </div>
    );
  }

  const W = m.areaX + PAD * 2, H = m.areaY + PAD * 2;
  const PL = placaDaMaquina(m), AU = areaUtil(m);
  const grade = [];
  for (let x = 0; x <= m.areaX; x += 10) grade.push(<line key={'x' + x} x1={x} y1={0} x2={x} y2={m.areaY} stroke={x % 50 ? '#e2e8f0' : '#cbd5e1'} strokeWidth={0.3} />);
  for (let y = 0; y <= m.areaY; y += 10) grade.push(<line key={'y' + y} x1={0} y1={y} x2={m.areaX} y2={y} stroke={y % 50 ? '#e2e8f0' : '#cbd5e1'} strokeWidth={0.3} />);
  const ty = (y) => PAD + m.areaY - y; // texto sem espelhar

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_300px]">
      <div className="card p-2">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <select className="rounded-md border border-slate-300 px-2 py-2 text-sm" value={pecaAdd} onChange={(e) => setPecaAdd(e.target.value)}>
            {proj.pieces.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
          <button className="btn" onClick={() => adicionar(true)}>+ Par (E e D)</button>
          <button className="btn" onClick={() => adicionar(false)}>+ 1 peça</button>
          <button className="btn" onClick={preencher} title="Coloca o máximo de pares que cabem na área">Encher a área</button>
          <button className="btn" onClick={() => organizar()}>Organizar automático</button>
          <button className="btn" onClick={() => { if (proj.layout.length && !confirm(`Tirar as ${proj.layout.length} peça(s) da mesa? As peças continuam cadastradas em Peças e costura; só as posições se perdem.`)) return; setProj({ ...proj, layout: [] }); setSel(null); }}>Limpar mesa</button>
        </div>
        <svg viewBox={`0 0 ${W + 70} ${H + 10}`} className="w-full touch-none select-none rounded-md bg-white" onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp} onPointerDown={() => setSel(null)}>
          <g ref={gRef} transform={`translate(${PAD}, ${PAD + m.areaY}) scale(1,-1)`}>
            {grade}
            <rect x={0} y={0} width={m.areaX} height={m.areaY} fill="none" stroke="#475569" strokeWidth={0.8} />
            <rect x={m.margem} y={m.margem} width={m.areaX - 2 * m.margem} height={m.areaY - 2 * m.margem - (m.faixaBarra || 0)} fill="none" stroke="#94a3b8" strokeWidth={0.4} strokeDasharray="2 2" />
            {PL.cadastrada && <>
              <rect x={PL.x0} y={PL.y0} width={PL.largura} height={PL.altura} rx={PL.raioCanto} fill="#e0f2fe" fillOpacity={0.5} stroke="#0369a1" strokeWidth={0.8} />
              <rect x={AU.x0} y={AU.y0} width={Math.max(0, AU.x1 - AU.x0)} height={Math.max(0, AU.y1 - AU.y0)} fill="none" stroke="#0369a1" strokeWidth={0.4} strokeDasharray="2 2" />
            </>}
            {m.faixaBarra > 0 && <rect x={0} y={m.areaY - m.faixaBarra} width={m.areaX} height={m.faixaBarra} fill="#fde68a" opacity={0.5} />}
            {geo.map((g) => {
              const prob = programa.probs?.[g.inst.id];
              const on = sel === g.inst.id;
              return (
                <g key={g.inst.id} onPointerDown={(e) => onDown(e, g.inst)} style={{ cursor: 'grab' }}>
                  {g.janela.map((w, k) => <path key={k} d={d(w, true)} fill={prob ? '#fee2e2' : on ? '#dbeafe' : '#fef3c7'} stroke={prob ? '#dc2626' : on ? '#1d4ed8' : '#b45309'} strokeWidth={prob || on ? 1 : 0.5} />)}
                  {g.costuras.map((c, k) => <path key={k} d={d(c.pts, c.closed)} fill="none" stroke="#1d4ed8" strokeWidth={0.5} strokeDasharray="1.6 1.2" />)}
                </g>
              );
            })}
            {simPath.saltos && <path d={simPath.saltos} fill="none" stroke="#64748b" strokeWidth={0.4} strokeDasharray="2 2" />}
            {simPath.s && <path d={simPath.s} fill="none" stroke="#16a34a" strokeWidth={1.1} strokeLinejoin="round" />}
            {sim.i > 0 && <circle cx={simPath.agulha[0]} cy={simPath.agulha[1]} r={2} fill="#dc2626" />}
            <g stroke="#dc2626" strokeWidth={0.8}>
              <line x1={m.origemX - 5} y1={m.origemY} x2={m.origemX + 5} y2={m.origemY} />
              <line x1={m.origemX} y1={m.origemY - 5} x2={m.origemX} y2={m.origemY + 5} />
            </g>
          </g>
          {geo.map((g) => {
            const xs = g.contour.map((p) => p[0]), ys = g.contour.map((p) => p[1]);
            const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
            const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
            return (
              <g key={g.inst.id} pointerEvents="none">
                <text x={PAD + cx} y={ty(cy) + 2.5} textAnchor="middle" fontSize={7} fontWeight={700} fill="#7c2d12">{g.inst.rotulo}</text>
                {sel === g.inst.id && <text x={PAD + cx} y={ty(Math.min(...ys)) + 7} textAnchor="middle" fontSize={5} fill="#1d4ed8">{w.toFixed(1)} × {h.toFixed(1)} mm</text>}
              </g>);
          })}
          <text x={PAD + m.origemX} y={ty(m.origemY) + 10} textAnchor="middle" fontSize={5.5} fill="#dc2626">origem</text>
          <text x={PAD} y={PAD - 4} fontSize={5.5} fill="#64748b">fundo (lado da barra de arraste)</text>
          <text x={PAD} y={H - 1} fontSize={5.5} fill="#64748b">frente (operador) · área {m.areaX} × {m.areaY} mm · grade de 10 mm{PL.cadastrada ? ` · azul = placa do gabarito ${PL.largura} × ${PL.altura} mm` : ''}</text>
        </svg>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button className="btn-v" onClick={() => setSim((s) => ({ ...s, on: !s.on, i: s.i >= totalPontos ? 0 : s.i }))}>{sim.on ? '⏸ Pausar' : '▶ Simular costura'}</button>
          <button className="btn" onClick={() => setSim((s) => ({ ...s, on: false, i: 0 }))}>Reiniciar</button>
          <label className="text-sm text-slate-600">Velocidade
            <select className="ml-1 rounded border border-slate-300 px-1 py-1" value={sim.vel} onChange={(e) => setSim({ ...sim, vel: +e.target.value })}>
              <option value={1}>lenta</option><option value={4}>normal</option><option value={15}>rápida</option>
            </select>
          </label>
          <input type="range" min={0} max={totalPontos} value={sim.i} onChange={(e) => setSim({ ...sim, on: false, i: +e.target.value })} className="min-w-40 flex-1" />
          <span className="text-xs text-slate-600">ponto {simPath.pontos} de {programa.stats?.pontos || 0} · cortes {simPath.cortes}</span>
        </div>
        {msg && <div className="mt-2 rounded-md bg-blue-50 p-2 text-sm text-blue-900">{msg}</div>}
      </div>

      <aside className="space-y-3">
        <div className="card">
          <div className="mb-2 font-semibold">Situação</div>
          <ul className="space-y-1 text-sm">
            <li>{programa.stats?.pecas || 0} peça(s) · {programa.stats?.costuras || 0} costura(s)</li>
            <li>{programa.stats?.pontos || 0} pontos · {programa.stats?.cortes || 0} cortes de linha</li>
            <li>Tempo estimado por ciclo: {Math.round(programa.stats?.segundos || 0)} s</li>
          </ul>
          {programa.avisos?.length ? (
            <ul className="mt-2 space-y-1 rounded-md bg-red-50 p-2 text-sm text-red-800">{programa.avisos.map((a, i) => <li key={i}>⚠ {a}</li>)}</ul>
          ) : programa.stats?.pecas ? <div className="mt-2 rounded-md bg-green-50 p-2 text-sm text-green-800">✓ Tudo dentro da área e sem peças encostadas.</div> : null}
        </div>
        {selInst ? (
          <div className="card space-y-2">
            <div className="font-semibold">Peça {selInst.rotulo} — {byId[selInst.pieceId]?.nome}</div>
            {(() => { const b = bbox([byId[selInst.pieceId].contour]); return (
              <div className="rounded-md bg-slate-100 px-2 py-1 text-sm">Tamanho da peça: <b>{b.w.toFixed(1)} × {b.h.toFixed(1)} mm</b> <span className="text-xs text-slate-500">(sem giro)</span></div>); })()}
            <div className="text-xs font-semibold text-slate-600">Posição do centro da peça na mesa (não é o tamanho):</div>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <label className="campo">Da esquerda (mm)<input type="number" step="0.5" value={selInst.x} onChange={(e) => upd(selInst.id, { x: +e.target.value })} /></label>
              <label className="campo">Da frente (mm)<input type="number" step="0.5" value={selInst.y} onChange={(e) => upd(selInst.id, { y: +e.target.value })} /></label>
              <label className="campo">Giro (°)<input type="number" step="1" value={selInst.rot} onChange={(e) => upd(selInst.id, { rot: +e.target.value })} /></label>
            </div>
            <div className="flex flex-wrap gap-1">
              <button className="btn" onClick={() => upd(selInst.id, { rot: (selInst.rot + 90) % 360 })}>Girar 90°</button>
              <button className="btn" onClick={() => upd(selInst.id, { rot: (selInst.rot + 5) % 360 })}>+5°</button>
              <button className="btn" onClick={() => upd(selInst.id, { rot: (selInst.rot + 355) % 360 })}>−5°</button>
              <button className="btn" onClick={() => upd(selInst.id, { mirror: !selInst.mirror })}>Espelhar (E/D)</button>
            </div>
            <label className="campo text-sm">Rótulo gravado no gabarito<input value={selInst.rotulo} onChange={(e) => upd(selInst.id, { rotulo: e.target.value })} /></label>
            <button className="btn w-full text-red-700" onClick={() => { setProj({ ...proj, layout: proj.layout.filter((l) => l.id !== selInst.id) }); setSel(null); }}>Remover esta peça da mesa</button>
          </div>
        ) : (
          <div className="card text-sm text-slate-600">Toque numa peça para mover, girar ou espelhar. Arraste com o dedo ou o mouse.</div>
        )}
        <button className="btn-p w-full" onClick={() => irPara('exportar')}>Próximo: exportar →</button>
      </aside>
    </div>
  );
}
