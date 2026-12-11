import React, { useEffect, useMemo, useRef, useState } from 'react';
import { parseDxf } from '../core/dxfImport.js';
import { area, bbox, offsetPolygon, girarPts, anguloEndireitar } from '../core/geom.js';
import { DEFAULT_SEAM, seamStitches, pontosPerigosos, anelCostura, fracaoNoAnel, editarTrechos, arcoCurto, voltaInteira, remapearTrechos } from '../core/stitches.js';
import { traseiroExemplo, retanguloExemplo, uid, centerPiece } from '../core/samples.js';
import { Num, Sel } from './Campo.jsx';
import Scanner from './Scanner.jsx';

const dPath = (pts, closed) => pts.length ? 'M' + pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L') + (closed ? 'Z' : '') : '';

function Preview({ peca, onToque, marcas = [], corMarca = '#9333ea', perigo = [] }) {
  const s = { ...DEFAULT_SEAM, ...peca.seam };
  const costuras = useMemo(() => { try { return seamStitches(peca); } catch { return []; } }, [peca]);
  const anel = useMemo(() => { try { return s.modo === 'dxf' ? null : anelCostura(peca); } catch { return null; } }, [peca]);
  const jan = useMemo(() => offsetPolygon(peca.contour, s.folgaJanela || 0), [peca]);
  const b = bbox([peca.contour]);
  const pad = 8;
  return (
    <svg viewBox={`${b.x0 - pad} ${-b.y1 - pad} ${b.w + 2 * pad} ${b.h + 2 * pad}`} className={`h-64 w-full rounded-md bg-slate-50 ${onToque ? 'cursor-crosshair' : ''}`}
      onClick={(e) => { if (!onToque) return; const sv = e.currentTarget; const q = sv.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; const r = q.matrixTransform(sv.getScreenCTM().inverse()); onToque([r.x, -r.y]); }}>
      <g transform="scale(1,-1)">
        {jan.map((j, i) => <path key={i} d={dPath(j, true)} fill="none" stroke="#b45309" strokeWidth={0.3} strokeDasharray="1 1" />)}
        <path d={dPath(peca.contour, true)} fill="#fef3c7" stroke="#92400e" strokeWidth={0.5} />
        {(peca.furos || []).map((f, i) => <path key={i} d={dPath(f, true)} fill="#fff" stroke="#92400e" strokeWidth={0.4} />)}
        {anel && <path d={dPath(anel, true)} fill="none" stroke="#94a3b8" strokeWidth={0.3} strokeDasharray="0.8 0.8" />}
        {costuras.map((c, i) => (
          <g key={i}>
            <path d={dPath(c.stitches, false)} fill="none" stroke="#1d4ed8" strokeWidth={0.35} />
            {c.stitches.map(([x, y], k) => {
              const curto = k > 0 && Math.hypot(x - c.stitches[k - 1][0], y - c.stitches[k - 1][1]) > 0.05 && Math.hypot(x - c.stitches[k - 1][0], y - c.stitches[k - 1][1]) < 1.0;
              return <circle key={k} cx={x} cy={y} r={curto ? 1.1 : 0.35} fill={curto ? '#dc2626' : '#1d4ed8'} />;
            })}
            {c.stitches[0] && <circle cx={c.stitches[0][0]} cy={c.stitches[0][1]} r={1.3} fill="#16a34a" />}
            {c.stitches.at(-1) && <circle cx={c.stitches.at(-1)[0]} cy={c.stitches.at(-1)[1]} r={1.3} fill="#dc2626" />}
          </g>
        ))}
        {perigo.map(({ p: [x, y] }, i) => <circle key={'x' + i} cx={x} cy={y} r={1.8} fill="none" stroke="#ea580c" strokeWidth={0.7} />)}
        {marcas.map(([x, y], i) => <circle key={'m' + i} cx={x} cy={y} r={1.6} fill={corMarca} />)}
        {marcas.length === 2 && <line x1={marcas[0][0]} y1={marcas[0][1]} x2={marcas[1][0]} y2={marcas[1][1]} stroke={corMarca} strokeWidth={0.6} />}
      </g>
    </svg>
  );
}

export default function Pecas({ proj, setProj, irPara }) {
  const [selId, setSelId] = useState(proj.pieces[0]?.id || null);
  const [msg, setMsg] = useState(null);
  const [scan, setScan] = useState(false);
  const [alinhar, setAlinhar] = useState(null); // null | [] | [p1] (modo 2 pontos)
  const [marcar, setMarcar] = useState(null);   // null | {op:'somar'|'apagar', pts:[{p,f}]}
  const [hist, setHist] = useState({});         // por peça: lista de trechos anteriores (para Desfazer)
  const [ultOp, setUltOp] = useState(null);     // {pecaId, antes, op, fa, fb, arco} (para Inverter último)
  const fileRef = useRef(null);
  const peca = proj.pieces.find((p) => p.id === selId);
  useEffect(() => { setMarcar(null); setAlinhar(null); }, [selId]);

  const addPeca = (p) => { setProj({ ...proj, pieces: [...proj.pieces, p] }); setSelId(p.id); };
  const updSeam = (ch) => setProj({ ...proj, pieces: proj.pieces.map((p) => {
    if (p.id !== selId) return p;
    let extra = {};
    // mudou partida/sentido/distância: os trechos continuam no mesmo lugar da peça
    if (!ch.trechos && ('inicio' in ch || 'sentido' in ch || 'distBorda' in ch)) {
      try { extra = { trechos: remapearTrechos(p, ch) }; } catch { /* mantém */ }
    }
    return { ...p, seam: { ...DEFAULT_SEAM, ...p.seam, ...ch, ...extra } };
  }) });
  // troca os trechos guardando o anterior para Desfazer
  const setTrechos = (novo, op) => {
    const antes = s.trechos || [{ de: 0, ate: 1 }];
    setHist({ ...hist, [selId]: [...(hist[selId] || []).slice(-29), antes] });
    if (!op) setUltOp(null);
    updSeam({ trechos: novo });
  };
  const desfazer = () => {
    const h = hist[selId] || [];
    if (!h.length) return;
    setHist({ ...hist, [selId]: h.slice(0, -1) });
    setUltOp(null);
    updSeam({ trechos: h[h.length - 1] });
  };
  const iniciarModo = (op) => { setAlinhar(null); setMarcar(marcar?.op === op ? null : { op, pts: [] }); };
  const updPeca = (ch) => setProj({ ...proj, pieces: proj.pieces.map((p) => (p.id === selId ? { ...p, ...ch } : p)) });
  const s = peca ? { ...DEFAULT_SEAM, ...peca.seam } : DEFAULT_SEAM;

  const abrirDxf = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const r = parseDxf(await f.text());
      if (!r.contours.length) throw new Error('Não achei nenhum contorno fechado no desenho. A peça precisa ser uma linha fechada (polilinha fechada, círculo ou linhas que se encontram).');
      const ordem = r.contours.slice().sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
      const c = centerPiece(ordem[0], [...ordem.slice(1).map((p) => ({ pts: p, closed: true })), ...r.seams]);
      const furos = c.extra.slice(0, ordem.length - 1).map((q) => q.pts);
      const dxfSeams = c.extra.slice(ordem.length - 1);
      const b = bbox([c.contour]);
      addPeca({ id: uid('p'), nome: f.name.replace(/\.dxf$/i, ''), contour: c.contour, furos, dxfSeams, seam: { modo: dxfSeams.length ? 'dxf' : 'auto' } });
      setMsg({ ok: true, t: `Peça importada: ${b.w.toFixed(1)} × ${b.h.toFixed(1)} mm. Unidade do desenho: ${r.units === 'não informado' ? 'não informada (considerei mm)' : r.units}. Confira a medida com a peça real.` + (dxfSeams.length ? ` Achei ${dxfSeams.length} linha(s) de costura na camada COSTURA.` : '') + (r.warn.length ? ' Avisos: ' + r.warn.join('; ') : '') });
    } catch (err) { setMsg({ ok: false, t: 'Não consegui ler o DXF: ' + err.message }); }
  };

  // gira a peça de verdade (contorno, furos e linhas de costura do DXF) e centraliza de novo
  const girarPeca = (graus) => {
    if (!graus) return;
    const g = (pts) => girarPts(pts, graus);
    const novo = { contour: g(peca.contour), furos: (peca.furos || []).map(g), dxfSeams: (peca.dxfSeams || []).map((q) => ({ ...q, pts: g(q.pts) })) };
    const c = centerPiece(novo.contour, [...novo.furos.map((p) => ({ pts: p })), ...novo.dxfSeams]);
    const nf = novo.furos.length;
    updPeca({ contour: c.contour, furos: c.extra.slice(0, nf).map((q) => q.pts), dxfSeams: c.extra.slice(nf) });
  };
  const toque = (p) => {
    if (!alinhar) return;
    const pts = [...alinhar, p];
    if (pts.length < 2) { setAlinhar(pts); return; }
    const ang = (Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]) * 180) / Math.PI;
    // leva a linha para a horizontal ou vertical mais próxima
    const alvo = Math.round(ang / 90) * 90;
    girarPeca(Math.round((alvo - ang) * 100) / 100);
    setAlinhar(null);
    setMsg({ ok: true, t: `Peça girada ${(alvo - ang).toFixed(2)}° para a linha marcada ficar ${Math.abs(alvo) % 180 === 0 ? 'horizontal' : 'vertical'}.` });
  };

  // somar/apagar trecho de costura tocando no começo e no fim
  const toqueTrecho = (p) => {
    const ring = anelCostura(peca);
    if (!ring) return;
    const r = fracaoNoAnel(ring, p);
    if (r.distancia > 8) { setMsg({ ok: false, t: 'Toque mais perto da borda da peça (em cima da linha da costura ou da linha cinza tracejada).' }); return; }
    const pts = [...marcar.pts, { p, f: r.f }];
    if (pts.length < 2) { setMarcar({ ...marcar, pts }); return; }
    const op = marcar.op;
    const antes = s.trechos || [{ de: 0, ate: 1 }];
    // somar partindo da volta inteira (sugestão do scanner) = começar do zero só com este trecho
    const base = op === 'somar' && voltaInteira(antes) ? [] : antes;
    const arco = arcoCurto(pts[0].f, pts[1].f);
    const novo = editarTrechos(base, arco, op);
    setTrechos(novo, op);
    setUltOp({ pecaId: selId, antes, base, op, arco });
    setMarcar(null);
    setMsg({ ok: true, t: (op === 'apagar' ? 'Trecho apagado.' : 'Trecho marcado.') + ' Se pegou o lado errado da peça, use "Inverter último". Errou? "Desfazer".' + (novo.length === 0 ? ' Atenção: esta peça ficou SEM costura.' : '') });
  };
  const inverterUltimo = () => {
    if (!ultOp || ultOp.pecaId !== selId) return;
    const arco = { de: ultOp.arco.ate, ate: ultOp.arco.de }; // o outro lado da peça entre os mesmos dois toques
    updSeam({ trechos: editarTrechos(ultOp.base, arco, ultOp.op) });
    setUltOp({ ...ultOp, arco });
  };
  const folgaAg = proj.machine?.folgaAgulha ?? 0.8;
  const perigo = useMemo(() => { try { return peca ? pontosPerigosos(peca, folgaAg) : []; } catch { return []; } }, [peca, folgaAg]);
  const podeDesfazer = (hist[selId] || []).length > 0;
  const podeInverter = ultOp && ultOp.pecaId === selId;
  const botoesCostura = (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <button className={marcar?.op === 'apagar' ? 'btn-p' : 'btn'} style={marcar?.op === 'apagar' ? { background: '#dc2626', borderColor: '#dc2626' } : { color: '#b91c1c' }} onClick={() => iniciarModo('apagar')}>
        {marcar?.op === 'apagar' ? (marcar.pts.length ? 'Toque no FIM do que vai apagar…' : 'Toque no INÍCIO do que vai apagar…') : '− Apagar trecho'}</button>
      <button className={marcar?.op === 'somar' ? 'btn-p' : 'btn'} onClick={() => iniciarModo('somar')}>
        {marcar?.op === 'somar' ? (marcar.pts.length ? 'Toque no FIM do trecho…' : 'Toque no INÍCIO do trecho…') : '+ Adicionar trecho'}</button>
      <button className="btn" disabled={!podeInverter} style={!podeInverter ? { opacity: 0.4 } : null} onClick={inverterUltimo}>⇄ Inverter último</button>
      <button className="btn" disabled={!podeDesfazer} style={!podeDesfazer ? { opacity: 0.4 } : null} onClick={desfazer}>↶ Desfazer</button>
      <button className="btn" onClick={() => setTrechos([{ de: 0, ate: 1 }])}>Volta inteira</button>
      <button className="btn" onClick={() => setTrechos([])}>Sem costura</button>
    </div>
  );

  const remover = () => {
    if (!confirm(`Remover a peça "${peca.nome}"? Ela também sai da mesa.`)) return;
    setProj({ ...proj, pieces: proj.pieces.filter((p) => p.id !== selId), layout: proj.layout.filter((l) => l.pieceId !== selId) });
    setSelId(null);
  };

  const trechos = s.trechos || [{ de: 0, ate: 1 }];
  const setTrecho = (i, ch) => updSeam({ trechos: trechos.map((t, k) => (k === i ? { ...t, ...ch } : t)) });

  return (
    <div className="grid gap-3 lg:grid-cols-[260px_1fr]">
      <aside className="space-y-2">
        <div className="card space-y-2">
          <div className="font-semibold">Peças do projeto</div>
          {proj.pieces.map((p) => (
            <button key={p.id} onClick={() => setSelId(p.id)} className={`block w-full rounded-md border px-3 py-2 text-left text-sm ${p.id === selId ? 'border-blue-700 bg-blue-50' : 'border-slate-200'}`}>{p.nome}</button>
          ))}
          {!proj.pieces.length && <div className="text-sm text-slate-500">Nenhuma peça ainda.</div>}
        </div>
        <div className="card space-y-2">
          <div className="font-semibold">Adicionar peça</div>
          <button className="btn-p w-full" onClick={() => fileRef.current.click()}>Abrir desenho DXF</button>
          <input ref={fileRef} type="file" accept=".dxf" className="hidden" onChange={abrirDxf} />
          <p className="text-xs text-slate-500">Do AutoCAD ou CorelDRAW, em mm. O contorno da peça precisa ser fechado. Linhas na camada "COSTURA" viram costura do jeito que foram desenhadas.</p>
          <button className="btn w-full" onClick={() => addPeca(traseiroExemplo())}>Exemplo: traseiro de sandália</button>
          <button className="btn w-full" onClick={() => addPeca(retanguloExemplo(100, 40))}>Exemplo: retângulo 100 × 40 (teste de medida)</button>
          <button className="btn-p w-full" onClick={() => setScan(true)}>Escanear peça ou molde (imagem)</button>
        </div>
      </aside>

      <section className="space-y-3">
        {scan && <Scanner onFechar={() => setScan(false)} onUsar={(p) => { addPeca(p); setScan(false); setMsg({ ok: true, t: `Peça "${p.nome}" lida do scanner. Confira a medida mostrada com a peça real antes de cortar o gabarito.` }); }} />}
        {msg && <div className={`rounded-md p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-900' : 'bg-red-50 text-red-800'}`}>{msg.t}</div>}
        {!peca ? <div className="card text-slate-600">Escolha ou adicione uma peça.</div> : (
          <>
            <div className="card">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <input className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 font-semibold" value={peca.nome} onChange={(e) => updPeca({ nome: e.target.value })} />
                <span className="text-sm text-slate-500">{bbox([peca.contour]).w.toFixed(1)} × {bbox([peca.contour]).h.toFixed(1)} mm</span>
                <button className="btn text-red-700" onClick={remover}>Remover</button>
              </div>
              <Preview peca={peca} onToque={alinhar ? toque : marcar ? toqueTrecho : null} marcas={alinhar || (marcar?.pts || []).map((m) => m.p)} corMarca={!alinhar && marcar?.op === 'apagar' ? '#dc2626' : '#9333ea'} perigo={perigo} />
              {perigo.length > 0 && <div className="mt-2 rounded border border-orange-300 bg-orange-50 p-2 text-sm text-orange-900">
                <b>Agulha pode bater no gabarito:</b> {perigo.length} ponto(s) {Math.min(...perigo.map((q) => q.d)) < 0 ? 'FORA da peça' : `a menos de ${folgaAg} mm da borda`} (círculos laranja). O DST fica bloqueado até corrigir. Como resolver: aumente a "Distância da borda", diminua os pontos ou o comprimento do arremate, ou apague a costura nesse ponto.
              </div>}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold">Endireitar:</span>
                <button className="btn" onClick={() => { const a = anguloEndireitar(peca.contour); girarPeca(a); setMsg({ ok: true, t: `Endireitada automaticamente: girada ${a.toFixed(2)}°.` }); }}>Automático</button>
                <button className={alinhar ? 'btn-p' : 'btn'} onClick={() => setAlinhar(alinhar ? null : [])}>{alinhar ? `Toque no ${alinhar.length + 1}º ponto…` : 'Por 2 pontos de uma borda reta'}</button>
                <button className="btn" onClick={() => girarPeca(-0.5)}>↻ 0,5°</button>
                <button className="btn" onClick={() => girarPeca(0.5)}>↺ 0,5°</button>
                <button className="btn" onClick={() => girarPeca(-90)}>↻ 90°</button>
              </div>
              {s.modo !== 'dxf' && <div className="mt-2">
                <div className="mb-1 text-sm font-semibold">Costura: <span className="font-normal text-slate-500">o scanner já sugere a volta inteira. Normalmente é só <b>apagar</b> onde não costura.</span></div>
                {botoesCostura}
              </div>}
              {marcar && <div className={`mt-1 text-xs ${marcar.op === 'apagar' ? 'text-red-700' : 'text-purple-800'}`}>{marcar.op === 'apagar'
                ? 'Toque na borda onde começa a parte SEM costura e depois onde ela termina. Apaga o caminho mais curto entre os dois toques (se pegar o lado errado, "Inverter último").'
                : 'Toque na borda onde a costura começa e depois onde termina. Pode tocar em cima da linha cinza tracejada (onde hoje não tem costura).'}</div>}
              {alinhar && <div className="mt-1 text-xs text-purple-800">Toque em dois pontos de uma borda que deveria ficar reta (deitada ou em pé). A peça gira para essa borda ficar alinhada.</div>}
              <div className="mt-1 text-xs text-slate-500">Amarelo = peça · tracejado marrom = janela do gabarito · azul = pontos · verde = início · vermelho grande = fim · bolinha vermelha = ponto curto demais (menos de 1 mm)</div>
            </div>
            <div className="card grid gap-3 sm:grid-cols-2">
              {peca.dxfSeams?.length > 0 && (
                <Sel rotulo="De onde vem a costura" valor={s.modo} onChange={(v) => updSeam({ modo: v })}
                  opcoes={[['dxf', 'Linhas desenhadas no DXF (camada COSTURA)'], ['auto', 'Automática, paralela à borda']]}
                  desc="Use as linhas do desenho quando a costura não acompanha a borda." />
              )}
              <Num rotulo="Comprimento do ponto" unid="mm" valor={s.ponto} onChange={(v) => updSeam({ ponto: v })} step={0.1} min={0.5} max={12}
                desc="Distância entre dois furos da agulha. Calçado: normalmente 2,5 a 4 mm." />
              {s.modo !== 'dxf' && <>
                <Num rotulo="Distância da borda" unid="mm" valor={s.distBorda} onChange={(v) => updSeam({ distBorda: v })} step={0.1} min={0.5}
                  desc="Da borda da peça até a linha de costura. Seu padrão: 1,5 mm." />
                <Num rotulo="Linhas paralelas" valor={s.linhas} onChange={(v) => updSeam({ linhas: Math.max(1, Math.round(v || 1)) })} step={1} min={1} max={5}
                  desc="Quantas costuras lado a lado (1 = só uma)." />
                {s.linhas > 1 && <Num rotulo="Espaço entre as linhas" unid="mm" valor={s.espacamento} onChange={(v) => updSeam({ espacamento: v })} step={0.1}
                  desc="Distância de uma linha paralela para a outra." />}
                <Sel rotulo="Sentido da costura" valor={s.sentido} onChange={(v) => updSeam({ sentido: v })}
                  opcoes={[['horario', 'Horário'], ['antihorario', 'Anti-horário']]} desc="Para que lado a agulha anda ao redor da peça." />
                <label className="campo block text-sm"><span className="font-semibold">Ponto de partida na volta: {Math.round((s.inicio || 0) * 100)}%</span>
                  <input type="range" min={0} max={1} step={0.005} value={s.inicio || 0} onChange={(e) => updSeam({ inicio: +e.target.value })} className="w-full" />
                  <span className="text-xs text-slate-500">Move o ponto verde (início) ao redor da peça. Os trechos abaixo contam a partir dele.</span></label>
              </>}
              <Sel rotulo="Arremate" valor={s.arremate?.tipo} onChange={(v) => updSeam({ arremate: { ...s.arremate, tipo: v } })}
                opcoes={[['vaivem', 'Vai-e-volta (reforço comum)'], ['condensado', 'Pontos curtos (mais discreto)'], ['sobreposicao', 'Sobreposição (só costura fechada, o mais limpo)'], ['nenhum', 'Sem arremate']]}
                desc="Como a costura é travada no começo e no fim para não desfiar." />
              {s.arremate?.tipo !== 'nenhum' && <>
                <Num rotulo="Pontos de arremate" valor={s.arremate?.pontos} onChange={(v) => updSeam({ arremate: { ...s.arremate, pontos: Math.max(1, Math.round(v || 1)) } })} step={1} min={1} max={8}
                  desc="Quantos pontos de reforço no começo e no fim." />
                {s.arremate?.tipo !== 'sobreposicao' && <Num rotulo="Comprimento do ponto de arremate" unid="mm" valor={s.arremate?.passo} onChange={(v) => updSeam({ arremate: { ...s.arremate, passo: v } })} step={0.1} min={0.5}
                  desc="Tamanho de cada ponto do reforço. Muito curto (abaixo de 1 mm) pode picotar o couro." />}
              </>}
              <Num rotulo="Folga da janela do gabarito" unid="mm" valor={s.folgaJanela} onChange={(v) => updSeam({ folgaJanela: v })} step={0.05} min={0}
                desc="Quanto a janela do gabarito fica maior que a peça. Encaixe na pressão: 0 mm (ou até -0,1 para apertar mais). Encaixe solto com tampa: 0,2 mm. Confirme sempre num corte de prova." />
            </div>
            {s.modo !== 'dxf' && (
              <div className="card space-y-2">
                <div className="font-semibold">Onde tem costura</div>
                {botoesCostura}
                <p className="text-xs text-slate-500">Use os botões e toque na borda da peça no desenho lá em cima. Azul = tem costura · cinza tracejado = sem costura. Os números abaixo são os mesmos trechos em % da volta, para ajuste fino.</p>
                {trechos.length === 0 && <div className="rounded bg-red-50 p-2 text-sm text-red-800">Esta peça está <b>sem costura</b>. Ela vai para a mesa e para o gabarito, mas a máquina não costura nada nela.</div>}
                {trechos.map((t, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="w-16 font-semibold">Trecho {i + 1}</span>
                    de <input type="number" className="w-20 rounded border border-slate-300 px-1 py-1" value={Math.round(t.de * 1000) / 10} onChange={(e) => setTrecho(i, { de: Math.min(1, Math.max(0, +e.target.value / 100)) })} />%
                    até <input type="number" className="w-20 rounded border border-slate-300 px-1 py-1" value={Math.round(t.ate * 1000) / 10} onChange={(e) => setTrecho(i, { ate: Math.min(1, Math.max(0, +e.target.value / 100)) })} />%
                    <button className="btn" onClick={() => setTrechos(trechos.filter((_, k) => k !== i))}>remover</button>
                  </div>
                ))}

              </div>
            )}
            <button className="btn-p w-full" onClick={() => irPara('mesa')}>Próximo: posicionar na mesa →</button>
          </>
        )}
      </section>
    </div>
  );
}
