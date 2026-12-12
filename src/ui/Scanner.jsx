import React, { useEffect, useMemo, useRef, useState } from 'react';
import { lerDPI, lerPeca, detectarRegua, medirCalibracao, escalaDoPerfil, CARTAO_ISO } from '../core/scan.js';
import { perfilScanner, salvarPerfilScanner, apagarPerfilScanner } from '../store.js';
import { centerPiece, uid } from '../core/samples.js';

// Tela de leitura de peça escaneada
export default function Scanner({ onUsar, onFechar }) {
  const [img, setImg] = useState(null);       // {data ImageData, nome, dpi}
  const [face, setFace] = useState('cima');   // qual lado ficou encostado no vidro
  const [limiar, setLimiar] = useState(null);
  const [clique, setClique] = useState(null); // ponto para escolher a peça
  const [modo, setModo] = useState('peca');   // 'peca' | 'regua'
  const [regua, setRegua] = useState([]);     // dois pontos (px)
  const [reguaMm, setReguaMm] = useState(100);
  const [res, setRes] = useState(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [suave, setSuave] = useState(0.3);
  const [reguaAuto, setReguaAuto] = useState(null); // {dpi} | 'buscando' | null
  const [perfil, setPerfil] = useState(() => perfilScanner()); // calibração do scanner salva
  const [calib, setCalib] = useState(false);  // painel de calibração aberto
  const [calMm, setCalMm] = useState({ maior: CARTAO_ISO.maior, menor: CARTAO_ISO.menor });
  const [calMsg, setCalMsg] = useState(null); // {ok, texto}
  const cv = useRef(null);
  const fileRef = useRef(null);

  const autoOk = reguaAuto && reguaAuto !== 'buscando';
  const difAuto = autoOk && img?.dpi ? (reguaAuto.dpi / img.dpi.x - 1) * 100 : null;
  // ordem de confiança: régua marcada à mão > régua lida sozinha (se o arquivo não tem DPI ou discorda) > DPI do arquivo
  const mmPorPxDPI = img?.dpi && !(difAuto !== null && Math.abs(difAuto) > 0.5) ? 25.4 / img.dpi.x : autoOk ? 1 / reguaAuto.pxPorMm : img?.dpi ? 25.4 / img.dpi.x : null;
  const mmPorPxRegua = regua.length === 2 && reguaMm > 0 ? reguaMm / Math.hypot(regua[1][0] - regua[0][0], regua[1][1] - regua[0][1]) : null;
  // calibração do scanner (cartão): vale se a imagem tem a resolução gravada e não foi "ajustada à página"
  const foraDeEscala = difAuto !== null && Math.abs(difAuto) > 0.5;
  // useMemo: mesmo objeto enquanto nada muda (senão a tela reprocessa sem parar)
  const mmPorPxPerfil = useMemo(() => (!foraDeEscala ? escalaDoPerfil(perfil, img?.dpi?.x) : null), [foraDeEscala, perfil, img]);
  const mmPorPx = mmPorPxRegua || mmPorPxPerfil || mmPorPxDPI;
  const mmX = mmPorPx && (typeof mmPorPx === 'object' ? mmPorPx.x : mmPorPx);
  const pct = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2).replace('.', ',')}%`;
  const difRegua = mmPorPxRegua && mmPorPxDPI ? ((mmPorPxRegua / mmPorPxDPI) - 1) * 100 : null;

  const abrir = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setErro(''); setRes(null); setRegua([]); setClique(null); setLimiar(null); setReguaAuto(null);
    if (/tif/i.test(f.type) || /\.tiff?$/i.test(f.name)) { setErro('O navegador não abre TIFF. No programa do scanner, salve em PNG (melhor) ou JPG de qualidade máxima.'); return; }
    try {
      const buf = await f.arrayBuffer();
      const dpi = lerDPI(buf);
      const bmp = await createImageBitmap(new Blob([buf]));
      const c = document.createElement('canvas');
      c.width = bmp.width; c.height = bmp.height;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bmp, 0, 0);
      const data = ctx.getImageData(0, 0, c.width, c.height);
      // zera de novo junto com a imagem nova: o ajuste calculado para a imagem anterior não pode valer nesta
      setLimiar(null); setClique(null); setRegua([]); setRes(null);
      setImg({ data, bmp, nome: f.name.replace(/\.[^.]+$/, ''), dpi });
      setReguaAuto('buscando');
      setTimeout(() => { try { setReguaAuto(detectarRegua(data)); } catch { setReguaAuto(null); } }, 50);
    } catch (err) { setErro('Não consegui abrir a imagem: ' + err.message); }
  };

  // processa sempre que algo muda
  useEffect(() => {
    if (!img || !mmPorPx) { setRes(null); return; }
    setOcupado(true);
    const t = setTimeout(() => {
      try {
        const r = lerPeca(img.data, { mmPorPx, limiar, escolher: clique, espelhar: face === 'cima', suave });
        setRes(r); setErro('');
        if (limiar === null && r.metodo === 'fundo') setLimiar(Math.round(r.limiar));
      } catch (err) { setRes(null); setErro(err.message); }
      setOcupado(false);
    }, 30);
    return () => clearTimeout(t);
  }, [img, mmPorPx, limiar, clique, face, suave]);

  // desenho da imagem + contorno encontrado
  useEffect(() => {
    if (!img || !cv.current) return;
    const c = cv.current, W = img.data.width, H = img.data.height;
    const esc = Math.min(1, 900 / W);
    c.width = Math.round(W * esc); c.height = Math.round(H * esc);
    const ctx = c.getContext('2d');
    ctx.drawImage(img.bmp, 0, 0, c.width, c.height);
    if (res) {
      ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 2; ctx.beginPath();
      res.contornoPx.forEach(([x, y], i) => (i ? ctx.lineTo(x * esc, y * esc) : ctx.moveTo(x * esc, y * esc)));
      ctx.closePath(); ctx.stroke();
    }
    ctx.fillStyle = '#ef4444';
    regua.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x * esc, y * esc, 5, 0, 7); ctx.fill(); });
    if (regua.length === 2) { ctx.strokeStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(regua[0][0] * esc, regua[0][1] * esc); ctx.lineTo(regua[1][0] * esc, regua[1][1] * esc); ctx.stroke(); }
  }, [img, res, regua]);

  const tocar = (e) => {
    const c = cv.current, r = c.getBoundingClientRect();
    const k = img.data.width / r.width;
    const p = [Math.round((e.clientX - r.left) * k), Math.round((e.clientY - r.top) * k)];
    if (modo === 'regua') setRegua((q) => (q.length >= 2 ? [p] : [...q, p]));
    else setClique(p);
  };

  const calibrar = () => {
    setCalMsg(null);
    if (!img.dpi) { setCalMsg({ ok: false, texto: 'Esta imagem não tem a resolução gravada. No programa do scanner, salve em PNG e escaneie de novo.' }); return; }
    if (foraDeEscala) { setCalMsg({ ok: false, texto: 'A régua desta imagem não confere com a resolução: o scanner deve estar em "ajustar à página". Desligue isso e escaneie de novo.' }); return; }
    try {
      const m = medirCalibracao(img.data, { maiorMm: calMm.maior, menorMm: calMm.menor, escolher: clique });
      const nominal = 25.4 / img.dpi.x;
      const p = { dpi: img.dpi.x, x: m.x, y: m.y, data: new Date().toISOString().slice(0, 10), maior: calMm.maior, menor: calMm.menor, erroX: (nominal / m.x - 1) * 100, erroY: (nominal / m.y - 1) * 100 };
      if (Math.abs(p.erroX) > 3 || Math.abs(p.erroY) > 3) throw new Error(`A diferença ficou grande demais (X ${pct(p.erroX)}, Y ${pct(p.erroY)}). Confira as medidas digitadas e se o scanner não está reduzindo a imagem.`);
      salvarPerfilScanner(p); setPerfil(p);
      setCalMsg({ ok: true, texto: `Calibrado. O scanner ${Math.abs(p.erroX) < 0.05 && Math.abs(p.erroY) < 0.05 ? 'já estava certo' : 'estava com'} X ${pct(p.erroX)} e Y ${pct(p.erroY)}${Math.abs(p.erroX) >= 0.05 || Math.abs(p.erroY) >= 0.05 ? ` (em 300 mm: ${(3 * Math.abs(p.erroX)).toFixed(1).replace('.', ',')} mm e ${(3 * Math.abs(p.erroY)).toFixed(1).replace('.', ',')} mm). A partir de agora isso é corrigido sozinho.` : '.'}` });
    } catch (err) { setCalMsg({ ok: false, texto: err.message }); }
  };

  const usar = () => {
    const c = centerPiece(res.contour);
    onUsar({ id: uid('p'), nome: img.nome, contour: c.contour, dxfSeams: [], seam: {}, origem: { tipo: 'scan', mmPorPx, calibrado: !!mmPorPxPerfil && !mmPorPxRegua, dpi: img.dpi?.x || null, face } });
  };

  return (
    <div className="card space-y-3 border-2 border-blue-700">
      <div className="flex items-center justify-between">
        <div className="font-semibold">Ler peça escaneada</div>
        <button className="btn" onClick={onFechar}>Fechar</button>
      </div>
      {!img && (
        <div className="space-y-2 text-sm text-slate-700">
          <p><b>Como escanear:</b></p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Peça (ou molde de cartão) bem plana sobre o vidro, com <b>fundo preto fosco</b> (cartolina ou EVA) e a tampa fechada.</li>
            <li>Ao lado, a pelo menos 2 cm da peça, uma <b>régua</b> ou um quadrado de 100 mm impresso, para conferir a medida.</li>
            <li>Scanner em <b>300 dpi</b>, colorido, sem "ajustar à página" e sem correção automática. Salve em <b>PNG</b> (ou JPG de qualidade máxima).</li>
            <li>Não mande pelo WhatsApp: ele diminui a imagem e apaga a medida. Use cabo, pendrive ou Drive.</li>
            <li>Coloque a peça <b>no meio do vidro</b>: perto das bordas o scanner distorce um pouco.</li>
            <li><b>Couro grosso faz sombra</b> na borda e a peça pode sair maior. O mais exato é escanear o <b>molde de papel ou cartão</b>. Se for o couro mesmo, escaneie de novo girando a peça meia volta e compare as duas medidas.</li>
          </ol>
          <div className={`rounded-md p-2 ${perfil ? 'bg-green-50 text-green-900' : 'bg-amber-50 text-amber-900'}`}>
            {perfil ? <>Scanner calibrado em {perfil.data.split('-').reverse().join('/')} (X {pct(perfil.erroX)}, Y {pct(perfil.erroY)}). A correção é aplicada sozinha.</>
              : <><b>Recomendado uma vez:</b> calibrar o scanner com um cartão de banco. Todo scanner estica um pouco a imagem num sentido (até 0,3%, quase 1 mm numa peça de 300 mm). Abra a imagem do cartão e use "Calibrar o scanner".</>}
          </div>
          <button className="btn-p" onClick={() => fileRef.current.click()}>Abrir imagem escaneada</button>
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={abrir} />
      {erro && <div className="rounded-md bg-red-50 p-2 text-sm text-red-800">{erro}</div>}
      {img && (
        <div className="grid gap-3 lg:grid-cols-[1fr_300px]">
          <div>
            <canvas ref={cv} onClick={tocar} className="w-full cursor-crosshair rounded-md border border-slate-300" />
            <div className="mt-1 text-xs text-slate-500">{modo === 'regua' ? 'Toque nas duas marcas da régua (ex.: 0 e 100 mm).' : 'Verde = contorno encontrado. Se pegou o objeto errado, toque em cima da peça.'} {ocupado && 'Processando…'}</div>
          </div>
          <div className="space-y-3 text-sm">
            <div>
              <div className="font-semibold">1. Medida (escala)</div>
              {img.dpi ? <div>Resolução gravada na imagem: <b>{Math.round(img.dpi.x)} dpi</b></div>
                : <div className="text-slate-600">A imagem não tem a resolução gravada.</div>}
              {reguaAuto === 'buscando' && <div className="text-slate-500">Procurando a régua na imagem…</div>}
              {autoOk && <div className={difAuto !== null && Math.abs(difAuto) > 0.5 ? 'text-amber-800' : 'text-green-800'}>Régua lida sozinha: <b>{reguaAuto.dpi.toFixed(1)} dpi</b>{difAuto !== null ? (Math.abs(difAuto) > 0.5 ? ` (diferente do arquivo em ${difAuto.toFixed(1)}%: usando a régua)` : ' (confere com o arquivo)') : ' (usando esta)'}</div>}
              {reguaAuto === null && !img.dpi && <div className="text-amber-800">Não achei a régua sozinho. Marque pela régua (obrigatório).</div>}
              {mmPorPxPerfil && !mmPorPxRegua && <div className="text-green-800">Calibração do scanner aplicada (X {pct(perfil.erroX)}, Y {pct(perfil.erroY)}).</div>}
              {perfil && !mmPorPxPerfil && img.dpi && foraDeEscala && <div className="text-amber-800">Calibração do scanner não aplicada: esta imagem parece reduzida ("ajustar à página").</div>}
              {mmPorPx && <div className="text-xs text-slate-500">Escala em uso: {mmX.toFixed(5)}{typeof mmPorPx === 'object' ? ` (X) / ${mmPorPx.y.toFixed(5)} (Y)` : ''} mm por pixel{mmPorPxRegua ? ' (régua marcada à mão)' : ''}</div>}
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <button className={modo === 'regua' ? 'btn-p' : 'btn'} onClick={() => { setModo(modo === 'regua' ? 'peca' : 'regua'); setRegua([]); }}>{modo === 'regua' ? 'Marcando régua…' : 'Conferir pela régua'}</button>
                {modo === 'regua' && <label>distância <input type="number" className="w-20 rounded border border-slate-300 px-1" value={reguaMm} onChange={(e) => setReguaMm(+e.target.value)} /> mm</label>}
              </div>
              {difRegua !== null && <div className={Math.abs(difRegua) > 0.5 ? 'text-amber-800' : 'text-green-800'}>Régua x resolução: diferença de {difRegua.toFixed(2)}%. {Math.abs(difRegua) > 0.5 ? 'Diferença grande: usando a medida da régua. Confira se o scanner não estava em "ajustar à página".' : 'Medida confirmada.'}</div>}
            </div>
            <div className="rounded-md border border-slate-200 p-2">
              <button className="w-full text-left font-semibold" onClick={() => { setCalib(!calib); setCalMsg(null); }}>{calib ? '▾' : '▸'} Calibrar o scanner (cartão de banco)</button>
              {calib && <div className="mt-1 space-y-1">
                <div className="text-xs text-slate-600">Escaneie <b>só o cartão</b>, pelo verso liso, no meio do vidro, sobre o fundo preto e <b>reto com a borda do vidro</b>, na mesma resolução que você usa para as peças. Abra essa imagem aqui e clique em Calibrar. Faça uma vez por scanner (e de novo se trocar a resolução).</div>
                <div className="flex flex-wrap items-center gap-1 text-xs">Medidas do objeto:
                  <input type="number" step="0.01" className="w-16 rounded border border-slate-300 px-1" value={calMm.maior} onChange={(e) => setCalMm({ ...calMm, maior: +e.target.value })} /> ×
                  <input type="number" step="0.01" className="w-16 rounded border border-slate-300 px-1" value={calMm.menor} onChange={(e) => setCalMm({ ...calMm, menor: +e.target.value })} /> mm
                  <span className="text-slate-500">(cartão de banco: 85,60 × 53,98, igual em todos)</span></div>
                <button className="btn-p w-full" onClick={calibrar}>Esta imagem é do cartão: calibrar</button>
                {calMsg && <div className={calMsg.ok ? 'text-green-800' : 'text-red-800'}>{calMsg.texto}</div>}
                {perfil && <button className="text-xs underline" onClick={() => { if (window.confirm('Apagar a calibração do scanner? As próximas leituras usam só a resolução do arquivo.')) { apagarPerfilScanner(); setPerfil(null); setCalMsg(null); } }}>Apagar calibração</button>}
              </div>}
            </div>
            <div>
              <div className="font-semibold">2. Qual lado ficou encostado no vidro?</div>
              <label className="flex gap-2"><input type="radio" checked={face === 'cima'} onChange={() => setFace('cima')} /> O lado de cima (acabado) — a imagem é espelhada para ficar igual à peça no gabarito</label>
              <label className="flex gap-2"><input type="radio" checked={face === 'avesso'} onChange={() => setFace('avesso')} /> O avesso — não espelhar</label>
            </div>
            <div>
              <div className="font-semibold">3. Separação do fundo</div>
              {res?.metodo === 'cor' && limiar === null
                ? <div className="text-xs text-slate-600">Automático pela cor da peça. Se o verde não pegou a peça certa, toque em cima dela. <button className="underline" onClick={() => setLimiar(60)}>Ajustar à mão</button></div>
                : <>
                  <input type="range" min={5} max={250} value={limiar ?? 50} onChange={(e) => setLimiar(+e.target.value)} className="w-full" />
                  <div className="text-xs text-slate-500">Se o contorno verde "vazar" para o fundo, aumente; se comer a borda da peça, diminua. <button className="underline" onClick={() => setLimiar(null)}>Voltar ao automático</button></div>
                </>}
            </div>
            <div>
              <div className="font-semibold">4. Suavizar a borda: {suave.toFixed(1)} mm</div>
              <input type="range" min={0} max={1.5} step={0.1} value={suave} onChange={(e) => setSuave(+e.target.value)} className="w-full" />
              <div className="text-xs text-slate-500">Tira os fiapos do cartão e o serrilhado do corte, para a costura não ficar "tremida". 0,3 mm serve para a maioria. Valores altos arredondam os cantos vivos.</div>
            </div>
            {res && <div className="rounded-md bg-slate-50 p-2">
              <div>Peça: <b>{res.larguraMm.toFixed(1)} × {res.alturaMm.toFixed(1)} mm</b> (meça a peça real e compare)</div>
              {res.pecas > 1 && <div className="text-xs text-slate-600">{res.pecas} objetos na imagem (régua, cartão…). Usando o maior; toque na peça se for outro.</div>}
              {res.tocaBorda && <div className="text-amber-800">⚠ A peça encosta na borda da imagem: pode estar cortada. Escaneie de novo com a peça mais para o meio.</div>}
            </div>}
            <button className="btn-v w-full" disabled={!res} style={{ opacity: res ? 1 : 0.5 }} onClick={usar}>Usar esta peça</button>
            <button className="btn w-full" onClick={() => fileRef.current.click()}>Abrir outra imagem</button>
          </div>
        </div>
      )}
    </div>
  );
}
