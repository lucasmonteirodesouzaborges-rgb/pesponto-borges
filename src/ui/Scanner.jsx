import React, { useEffect, useRef, useState } from 'react';
import { lerDPI, lerPeca, detectarRegua } from '../core/scan.js';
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
  const cv = useRef(null);
  const fileRef = useRef(null);

  const autoOk = reguaAuto && reguaAuto !== 'buscando';
  const difAuto = autoOk && img?.dpi ? (reguaAuto.dpi / img.dpi.x - 1) * 100 : null;
  // ordem de confiança: régua marcada à mão > régua lida sozinha (se o arquivo não tem DPI ou discorda) > DPI do arquivo
  const mmPorPxDPI = img?.dpi && !(difAuto !== null && Math.abs(difAuto) > 0.5) ? 25.4 / img.dpi.x : autoOk ? 1 / reguaAuto.pxPorMm : img?.dpi ? 25.4 / img.dpi.x : null;
  const mmPorPxRegua = regua.length === 2 && reguaMm > 0 ? reguaMm / Math.hypot(regua[1][0] - regua[0][0], regua[1][1] - regua[0][1]) : null;
  const mmPorPx = mmPorPxRegua || mmPorPxDPI;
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

  const usar = () => {
    const c = centerPiece(res.contour);
    onUsar({ id: uid('p'), nome: img.nome, contour: c.contour, dxfSeams: [], seam: {}, origem: { tipo: 'scan', mmPorPx, dpi: img.dpi?.x || null, face } });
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
          </ol>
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
              {mmPorPx && <div className="text-xs text-slate-500">Escala em uso: {(mmPorPx).toFixed(5)} mm por pixel{mmPorPxRegua ? ' (régua marcada à mão)' : ''}</div>}
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <button className={modo === 'regua' ? 'btn-p' : 'btn'} onClick={() => { setModo(modo === 'regua' ? 'peca' : 'regua'); setRegua([]); }}>{modo === 'regua' ? 'Marcando régua…' : 'Conferir pela régua'}</button>
                {modo === 'regua' && <label>distância <input type="number" className="w-20 rounded border border-slate-300 px-1" value={reguaMm} onChange={(e) => setReguaMm(+e.target.value)} /> mm</label>}
              </div>
              {difRegua !== null && <div className={Math.abs(difRegua) > 0.5 ? 'text-amber-800' : 'text-green-800'}>Régua x resolução: diferença de {difRegua.toFixed(2)}%. {Math.abs(difRegua) > 0.5 ? 'Diferença grande: usando a medida da régua. Confira se o scanner não estava em "ajustar à página".' : 'Medida confirmada.'}</div>}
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
