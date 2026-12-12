import React, { useEffect, useMemo, useRef, useState } from 'react';
import { parseDxf, medidaSuspeita } from '../core/dxfImport.js';
import { area, bbox, offsetPolygon, girarPts, anguloEndireitar } from '../core/geom.js';
import { DEFAULT_SEAM, seamStitches, pontosPerigosos, anelCostura, fracaoNoAnel, editarTrechos, arcoCurto, voltaInteira, remapearTrechos, remapearPorContorno } from '../core/stitches.js';
import { limparPiques, selecionarTrecho, retaNoTrecho, suavizarTrecho, moverPontos, garantirVertice, apagarPonto, indicesTrecho, projetar } from '../core/editContorno.js';
import { traseiroExemplo, retanguloExemplo, uid, centerPiece } from '../core/samples.js';
import { Num, Sel } from './Campo.jsx';
import Scanner from './Scanner.jsx';

const dPath = (pts, closed) => pts.length ? 'M' + pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L') + (closed ? 'Z' : '') : '';

function Preview({ peca, onToque, marcas = [], corMarca = '#9333ea', perigo = [], realce = null, zoom = null, grande = false }) {
  const s = { ...DEFAULT_SEAM, ...peca.seam };
  const costuras = useMemo(() => { try { return seamStitches(peca); } catch { return []; } }, [peca]);
  const anel = useMemo(() => { try { return s.modo === 'dxf' ? null : anelCostura(peca); } catch { return null; } }, [peca]);
  const jan = useMemo(() => offsetPolygon(peca.contour, s.folgaJanela || 0), [peca]);
  const b = bbox([peca.contour]);
  const pad = 8;
  return (
    <svg viewBox={zoom ? `${zoom.cx - zoom.r} ${-zoom.cy - zoom.r * 0.7} ${zoom.r * 2} ${zoom.r * 1.4}` : `${b.x0 - pad} ${-b.y1 - pad} ${b.w + 2 * pad} ${b.h + 2 * pad}`} className={`${grande ? 'h-[60vh]' : 'h-64'} w-full rounded-md bg-slate-50 ${onToque ? 'cursor-crosshair' : ''}`}
      onClick={(e) => { if (!onToque) return; const sv = e.currentTarget; const q = sv.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; const r = q.matrixTransform(sv.getScreenCTM().inverse()); onToque([r.x, -r.y]); }}>
      <g transform="scale(1,-1)">
        {jan.map((j, i) => <path key={i} d={dPath(j, true)} fill="none" stroke="#b45309" strokeWidth={0.3} strokeDasharray="1 1" />)}
        <path d={dPath(peca.contour, true)} fill="#fef3c7" stroke="#92400e" strokeWidth={zoom ? 1.5 : 0.5} vectorEffect={zoom ? 'non-scaling-stroke' : undefined} />
        {(peca.furos || []).map((f, i) => <path key={i} d={dPath(f, true)} fill="#fff" stroke="#92400e" strokeWidth={0.4} />)}
        {anel && <path d={dPath(anel, true)} fill="none" stroke="#94a3b8" strokeWidth={0.3} strokeDasharray="0.8 0.8" />}
        {costuras.map((c, i) => (
          <g key={i}>
            <path d={dPath(c.stitches, false)} fill="none" stroke="#1d4ed8" strokeWidth={zoom ? 1.2 : 0.35} vectorEffect={zoom ? 'non-scaling-stroke' : undefined} />
            {c.stitches.map(([x, y], k) => {
              const curto = k > 0 && Math.hypot(x - c.stitches[k - 1][0], y - c.stitches[k - 1][1]) > 0.05 && Math.hypot(x - c.stitches[k - 1][0], y - c.stitches[k - 1][1]) < 1.0;
              return <circle key={k} cx={x} cy={y} r={curto ? 1.1 : 0.35} fill={curto ? '#dc2626' : '#1d4ed8'} />;
            })}
            {c.stitches[0] && <circle cx={c.stitches[0][0]} cy={c.stitches[0][1]} r={1.3} fill="#16a34a" />}
            {c.stitches.at(-1) && <circle cx={c.stitches.at(-1)[0]} cy={c.stitches.at(-1)[1]} r={1.3} fill="#dc2626" />}
          </g>
        ))}
        {perigo.map(({ p: [x, y] }, i) => <circle key={'x' + i} cx={x} cy={y} r={1.8} fill="none" stroke="#ea580c" strokeWidth={0.7} />)}
        {realce?.trecho && <path d={dPath(realce.trecho, false)} fill="none" stroke="#ea580c" strokeWidth={zoom ? zoom.r / 60 : 1.2} strokeLinecap="round" />}
        {realce?.ponto && <circle cx={realce.ponto[0]} cy={realce.ponto[1]} r={zoom ? zoom.r / 40 : 1.6} fill="none" stroke="#ea580c" strokeWidth={zoom ? zoom.r / 120 : 0.6} />}
        {zoom && peca.contour.map(([x, y], i) => <circle key={'v' + i} cx={x} cy={y} r={zoom.r / 200} fill="#92400e" />)}
        {marcas.map(([x, y], i) => <circle key={'m' + i} cx={x} cy={y} r={zoom ? zoom.r / 50 : 1.6} fill={corMarca} />)}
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
  const [hist, setHist] = useState({});         // por peça: lista de {trechos, contour} anteriores (para Desfazer)
  const [edit, setEdit] = useState(null);       // edição de contorno: {modo, pts:[], sel}
  const [passo, setPasso] = useState(0.1);      // passo das setas (mm)
  const [zoom, setZoom] = useState(null);       // {cx, cy, r}
  const [grande, setGrande] = useState(false);
  const [optPique, setOptPique] = useState({ larguraMax: 5, fundoMax: 2.5 });
  const [ultOp, setUltOp] = useState(null);     // {pecaId, antes, op, fa, fb, arco} (para Inverter último)
  const fileRef = useRef(null);
  const peca = proj.pieces.find((p) => p.id === selId);
  useEffect(() => { setMarcar(null); setAlinhar(null); setEdit(null); setZoom(null); }, [selId]);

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
  const guardar = () => setHist({ ...hist, [selId]: [...(hist[selId] || []).slice(-59), { trechos: s.trechos || [{ de: 0, ate: 1 }], contour: peca.contour }] });
  const setTrechos = (novo, op) => {
    guardar();
    if (!op) setUltOp(null);
    updSeam({ trechos: novo });
  };
  const desfazer = () => {
    const h = hist[selId] || [];
    if (!h.length) return;
    setHist({ ...hist, [selId]: h.slice(0, -1) });
    setUltOp(null);
    const ult = h[h.length - 1];
    if (Array.isArray(ult)) { updSeam({ trechos: ult }); return; }
    setEdit(edit ? { ...edit, pts: [], sel: null } : null);
    updPeca({ contour: ult.contour, seam: { ...DEFAULT_SEAM, ...peca.seam, trechos: ult.trechos } });
  };
  // troca o contorno: guarda para Desfazer, mantém os trechos de costura no mesmo lugar da peça
  const setContorno = (novo, { guardarHist = true } = {}) => {
    if (!novo || novo.length < 3) return;
    if (guardarHist) guardar();
    let trechos = s.trechos;
    try { trechos = remapearPorContorno(peca, { ...peca, contour: novo }); } catch { /* mantém */ }
    updPeca({ contour: novo, contourOriginal: peca.contourOriginal || peca.contour, seam: { ...DEFAULT_SEAM, ...peca.seam, trechos } });
  };
  const iniciarEdit = (modo) => { setMarcar(null); setAlinhar(null); setEdit(edit?.modo === modo ? null : { modo, pts: [], sel: null }); };
  const toqueEdit = (p) => {
    const pr = projetar(peca.contour, p);
    const tolTq = zoom ? zoom.r / 8 : 6;
    if (pr.dist > tolTq) { setMsg({ ok: false, t: 'Toque em cima da borda da peça (linha marrom).' }); return; }
    const m = edit.modo;
    if (m === 'ponto' || m === 'apagar') {
      if (m === 'apagar') {
        let iv = -1, dv = Infinity;
        peca.contour.forEach((v, i) => { const d = Math.hypot(v[0] - p[0], v[1] - p[1]); if (d < dv) { dv = d; iv = i; } });
        if (dv > tolTq / 2) { setMsg({ ok: false, t: 'Toque mais perto de um ponto (bolinhas marrons aparecem com o zoom).' }); return; }
        setContorno(apagarPonto(peca.contour, iv));
        setMsg({ ok: true, t: 'Ponto apagado: os vizinhos foram ligados por uma reta.' });
        return;
      }
      const g = garantirVertice(peca.contour, pr.q, zoom ? zoom.r / 40 : 0.8);
      if (g.poly !== peca.contour) setContorno(g.poly);
      setEdit({ ...edit, sel: { idx: g.idx, p0: g.poly[g.idx] }, pts: [] });
      return;
    }
    const pts = [...edit.pts, pr.q];
    if (pts.length < 2) { setEdit({ ...edit, pts }); return; }
    const sel = selecionarTrecho(peca.contour, pts[0], pts[1]);
    if (!sel) { setEdit({ ...edit, pts: [] }); return; }
    aplicarTrecho(m, sel, pts, false);
  };
  const aplicarTrecho = (m, sel, pts, outro, base = peca.contour) => {
    if (m === 'reta') setContorno(retaNoTrecho(sel.poly, sel.ia, sel.ib), { guardarHist: !outro });
    else if (m === 'curva') setContorno(suavizarTrecho(sel.poly, sel.ia, sel.ib), { guardarHist: !outro });
    else if (m === 'trecho') { setContorno(sel.poly, { guardarHist: !outro }); }
    setEdit({ ...edit, pts: [], sel: m === 'trecho' ? { ia: sel.ia, ib: sel.ib } : null, ult: { m, pts, outro, base } });
    if (m !== 'trecho') setMsg({ ok: true, t: (m === 'reta' ? 'Trecho trocado por uma reta.' : 'Trecho suavizado.') + ' Pegou o lado errado da peça? "Outro lado". Errou? "Desfazer".' });
  };
  const outroLado = () => {
    const u = edit?.ult;
    if (!u) return;
    const sel = selecionarTrecho(u.base, u.pts[0], u.pts[1], !u.outro);
    if (!sel) return;
    if (u.m === 'trecho') { updPeca({ contour: sel.poly }); setEdit({ ...edit, sel: { ia: sel.ia, ib: sel.ib }, ult: { ...u, outro: !u.outro } }); return; }
    // refaz a partir do contorno de antes
    const novo = u.m === 'reta' ? retaNoTrecho(sel.poly, sel.ia, sel.ib) : suavizarTrecho(sel.poly, sel.ia, sel.ib);
    let trechos = s.trechos;
    try { trechos = remapearPorContorno({ ...peca, contour: u.base }, { ...peca, contour: novo }); } catch { /* mantém */ }
    updPeca({ contour: novo, seam: { ...DEFAULT_SEAM, ...peca.seam, trechos } });
    setEdit({ ...edit, ult: { ...u, outro: !u.outro } });
  };
  const seta = (dx, dy) => {
    const sl = edit?.sel;
    if (!sl) return;
    const idx = sl.idx !== undefined ? [sl.idx] : indicesTrecho(peca.contour.length, sl.ia, sl.ib);
    setContorno(moverPontos(peca.contour, idx, dx * passo, dy * passo));
  };
  const rodarPiques = () => {
    const r = limparPiques(peca.contour, optPique);
    if (!r.n) { setMsg({ ok: true, t: 'Nenhum pique encontrado com essas medidas. Se ainda houver algum, aumente o "Tamanho máximo" ou use "Reta entre 2 pontos" nele.' }); return; }
    setContorno(r.poly);
    setMsg({ ok: true, t: `${r.n} pique(s) removido(s). Confira no desenho (use o zoom). Se tirou algo que não era pique, "Desfazer".` });
  };
  const centroZoom = () => {
    const sl = edit?.sel, c = peca.contour;
    if (sl?.idx !== undefined) return c[sl.idx];
    if (sl?.ia !== undefined) return c[sl.ia];
    if (edit?.pts?.length) return edit.pts[0];
    const b = bbox([c]); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  };
  const mudarZoom = (f) => {
    const b = bbox([peca.contour]);
    const r0 = Math.max(b.w, b.h) * 0.6;
    const r = Math.max(2, Math.min(r0, (zoom?.r || r0) / f));
    if (r >= r0 - 1e-6) { setZoom(null); return; }
    const [cx, cy] = zoom && f > 1 && !edit?.sel ? [zoom.cx, zoom.cy] : centroZoom();
    setZoom({ cx, cy, r });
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
      const id = uid('p');
      addPeca({ id, nome: f.name.replace(/\.dxf$/i, ''), contour: c.contour, furos, dxfSeams, seam: { modo: dxfSeams.length ? 'dxf' : 'auto' } });
      const susp = medidaSuspeita(b.w, b.h, proj.machine.areaX, proj.machine.areaY);
      setMsg({ ok: !susp, escala: susp ? { id, sugestoes: susp.sugestoes } : null, t: (susp ? `⚠ ${susp.motivo} ` : '') + `Peça importada: ${b.w.toFixed(1)} × ${b.h.toFixed(1)} mm. Unidade do desenho: ${r.semUnidade ? 'não informada no arquivo (considerei mm)' : r.units}. Confira a medida com a peça real.` + (r.deBloco ? ` O desenho estava agrupado em bloco: desmontei sozinho.` : '') + (ordem.length > 1 ? ` ${ordem.length - 1} contorno(s) menor(es) dentro da peça viraram furos.` : '') + (dxfSeams.length ? ` Achei ${dxfSeams.length} linha(s) de costura na camada COSTURA.` : '') + (r.warn.length ? ' Avisos: ' + r.warn.join('; ') : '') });
    } catch (err) { setMsg({ ok: false, t: 'Não consegui ler o DXF: ' + err.message }); }
  };

  // muda a escala da peça (desenho que veio em polegada/cm)
  const escalarPeca = (id, k) => {
    const e = (pts) => pts.map(([x, y]) => [x * k, y * k]);
    setProj({ ...proj, pieces: proj.pieces.map((p) => (p.id !== id ? p : { ...p, contour: e(p.contour), furos: (p.furos || []).map(e), dxfSeams: (p.dxfSeams || []).map((q) => ({ ...q, pts: e(q.pts) })) })) });
    const pc = proj.pieces.find((p) => p.id === id);
    if (pc) { const b = bbox([pc.contour]); setMsg({ ok: true, t: `Escala corrigida: agora a peça tem ${(b.w * k).toFixed(1)} × ${(b.h * k).toFixed(1)} mm. Confira com a peça real.` }); }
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
  // um clique: endireita, limpa os piques e centraliza (um Desfazer volta tudo)
  const prepararPeca = () => {
    guardar();
    // scanner torto dá ângulo pequeno; ângulo grande quer dizer que a peça não tem "lado reto" (não gira sozinho)
    const a0 = anguloEndireitar(peca.contour);
    const a = Math.abs(a0) <= 8 ? a0 : 0;
    const g = (pts) => (a ? girarPts(pts, a) : pts);
    const r = limparPiques(g(peca.contour), optPique);
    const furos = (peca.furos || []).map(g), dxfSeams = (peca.dxfSeams || []).map((q) => ({ ...q, pts: g(q.pts) }));
    const c = centerPiece(r.poly, [...furos.map((p) => ({ pts: p })), ...dxfSeams]);
    const nf = furos.length;
    let trechos = s.trechos;
    try { trechos = remapearPorContorno({ ...peca, contour: centerPiece(g(peca.contour), []).contour }, { ...peca, contour: c.contour }); } catch { /* mantém */ }
    updPeca({ contour: c.contour, contourOriginal: peca.contourOriginal || peca.contour, furos: c.extra.slice(0, nf).map((q) => q.pts), dxfSeams: c.extra.slice(nf), seam: { ...DEFAULT_SEAM, ...peca.seam, trechos } });
    setMsg({ ok: true, t: `Peça preparada: ${a ? `girada ${a.toFixed(1)}°` : (a0 ? 'não girei (a peça não tem um lado reto claro; se estiver torta, use "Por 2 pontos de uma borda reta")' : 'já estava reta')}, ${r.n} pique(s) removido(s). Confira com o zoom e apague os trechos que não costuram. Não gostou? "Desfazer".` });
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
        {msg && <div className={`rounded-md p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-900' : 'bg-red-50 text-red-800'}`}>{msg.t}
          {msg.escala && <div className="mt-2 flex flex-wrap gap-2">{msg.escala.sugestoes.map((q) => <button key={q.rotulo} className="btn" onClick={() => escalarPeca(msg.escala.id, q.fator)}>{q.rotulo}</button>)}</div>}</div>}
        {!peca ? <div className="card text-slate-600">Escolha ou adicione uma peça.</div> : (
          <>
            <div className="card">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <input className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 font-semibold" value={peca.nome} onChange={(e) => updPeca({ nome: e.target.value })} />
                <span className="text-sm text-slate-500">{bbox([peca.contour]).w.toFixed(1)} × {bbox([peca.contour]).h.toFixed(1)} mm</span>
                <button className="btn text-red-700" onClick={remover}>Remover</button>
              </div>
              <div className="relative">
              <Preview peca={peca} onToque={alinhar ? toque : marcar ? toqueTrecho : edit ? toqueEdit : (zoom ? (p) => setZoom({ ...zoom, cx: p[0], cy: p[1] }) : null)}
                marcas={alinhar || (marcar?.pts || []).map((m) => m.p).concat(edit?.pts || [])} corMarca={!alinhar && marcar?.op === 'apagar' ? '#dc2626' : '#9333ea'} perigo={perigo}
                zoom={zoom} grande={grande}
                realce={edit?.sel?.idx !== undefined ? { ponto: peca.contour[edit.sel.idx] } : edit?.sel?.ia !== undefined ? { trecho: indicesTrecho(peca.contour.length, edit.sel.ia, edit.sel.ib).map((k) => peca.contour[k]) } : null} />
              {edit?.sel && <div className="absolute bottom-2 right-2 rounded-lg border border-orange-300 bg-white/90 p-2 shadow">
                <div className="mb-1 text-center text-xs font-semibold text-orange-800">{edit.sel.idx !== undefined ? 'Mover ponto' : 'Mover trecho'}</div>
                <div className="grid grid-cols-3 gap-1">
                  <span /><button className="btn" onClick={() => seta(0, 1)}>↑</button><span />
                  <button className="btn" onClick={() => seta(-1, 0)}>←</button><span className="self-center text-center text-xs">{String(passo).replace('.', ',')} mm</span><button className="btn" onClick={() => seta(1, 0)}>→</button>
                  <span /><button className="btn" onClick={() => seta(0, -1)}>↓</button><span />
                </div>
                <div className="mt-1 flex items-center justify-center gap-1 text-xs">passo{[0.1, 0.5, 1].map((v) => <button key={v} className={passo === v ? 'btn-p px-2 py-0.5' : 'btn px-2 py-0.5'} onClick={() => setPasso(v)}>{String(v).replace('.', ',')}</button>)}</div>
                <button className="btn mt-1 w-full" onClick={() => setEdit({ ...edit, sel: null })}>Concluir</button>
              </div>}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold">Zoom:</span>
                <button className="btn" onClick={() => mudarZoom(2)}>＋</button>
                <button className="btn" onClick={() => mudarZoom(0.5)}>－</button>
                <button className="btn" onClick={() => setZoom(null)}>Ver tudo</button>
                <button className="btn" onClick={() => setGrande(!grande)}>{grande ? 'Tela normal' : 'Tela grande'}</button>
                {zoom && !edit && !marcar && !alinhar && <span className="text-xs text-slate-500">Toque no desenho para centralizar ali.</span>}
              </div>
              {perigo.length > 0 && <div className="mt-2 rounded border border-orange-300 bg-orange-50 p-2 text-sm text-orange-900">
                <b>Agulha pode bater no gabarito:</b> {perigo.length} ponto(s) {Math.min(...perigo.map((q) => q.d)) < 0 ? 'FORA da peça' : `a menos de ${folgaAg} mm da borda`} (círculos laranja). O DST fica bloqueado até corrigir. Como resolver: aumente a "Distância da borda", diminua os pontos ou o comprimento do arremate, ou apague a costura nesse ponto.
              </div>}
              {s.modo !== 'dxf' && <button className="btn-p mt-2 w-full" onClick={prepararPeca}>⚡ Preparar peça (endireitar + limpar piques)</button>}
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
              {s.modo !== 'dxf' && <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-2">
                <div className="text-sm font-semibold">Ajustar contorno <span className="font-normal text-slate-600">(piques, retas, pontos — a costura e a janela do gabarito acompanham)</span></div>
                <div className="mt-2 flex flex-wrap items-end gap-2 text-sm">
                  <button className="btn-p" onClick={rodarPiques}>Limpar piques automático</button>
                  <label className="flex items-center gap-1 text-xs">Tamanho máx. (mm)<input type="number" step="0.5" min="1" className="w-16 rounded border px-1 py-1" value={optPique.larguraMax} onChange={(e) => setOptPique({ ...optPique, larguraMax: +e.target.value || 5 })} /></label>
                  <label className="flex items-center gap-1 text-xs">Fundo máx. (mm)<input type="number" step="0.5" min="0.5" className="w-16 rounded border px-1 py-1" value={optPique.fundoMax} onChange={(e) => setOptPique({ ...optPique, fundoMax: +e.target.value || 2.5 })} /></label>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  {[['reta', 'Reta entre 2 pontos'], ['curva', 'Curva suave entre 2 pontos'], ['ponto', 'Mover ponto'], ['trecho', 'Mover trecho'], ['apagar', 'Apagar ponto']].map(([k, t]) => (
                    <button key={k} className={edit?.modo === k ? 'btn-p' : 'btn'} onClick={() => iniciarEdit(k)}>{t}</button>
                  ))}
                  <button className="btn" disabled={!edit?.ult} style={!edit?.ult ? { opacity: 0.4 } : null} onClick={outroLado}>⇄ Outro lado</button>
                  <button className="btn" disabled={!podeDesfazer} style={!podeDesfazer ? { opacity: 0.4 } : null} onClick={desfazer}>↶ Desfazer</button>
                  {peca.contourOriginal && <button className="btn" onClick={() => { setContorno(peca.contourOriginal); setEdit(null); }}>Voltar ao original</button>}
                </div>
                {edit && <div className="mt-1 text-xs text-amber-900">{{
                  reta: 'Toque na borda ANTES do pique e depois DEPOIS dele. O pedaço entre os dois toques vira uma reta.',
                  curva: 'Para pique em borda curva: toque antes e depois. O pedaço vira uma curva suave, acompanhando a borda.',
                  ponto: 'Toque na borda: o ponto fica marcado em laranja. Mova com as setas. Toque em outro lugar para escolher outro ponto.',
                  trecho: 'Toque no início e no fim do trecho. Ele fica em laranja e anda inteiro com as setas (os vizinhos esticam).',
                  apagar: 'Use o zoom e toque numa bolinha marrom (ponto do contorno). Ela some e os vizinhos são ligados por reta.',
                }[edit.modo]}</div>}
              </div>}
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
              <Sel rotulo="Ponto nas curvas" valor={String(s.curvaTol ?? 0.2)} onChange={(v) => updSeam({ curvaTol: +v })}
                opcoes={[['0.2', 'Encurta nas curvas fechadas (recomendado)'], ['0.1', 'Encurta mais (curva bem redonda)'], ['0', 'Igual em toda a volta']]}
                desc="Em curva fechada (ex.: bico, canto arredondado) o ponto comprido fica reto e 'corta' a curva. Os programas profissionais encurtam o ponto ali, sem ficar menor que 1,5 mm (não picota o couro)." />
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
              <Num rotulo="Folga da janela do gabarito" unid="mm" valor={s.folgaJanela} onChange={(v) => updSeam({ folgaJanela: v })} step={0.05} min={-1}
                desc="Quanto a janela fica maior (+) ou menor (−) que a peça. Encaixe na pressão: comece em 0. O jeito fácil de acertar é a prova de 3 janelas na aba Exportar." />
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
