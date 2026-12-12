// Guarda os projetos no próprio aparelho (navegador) e faz backup/restauração em arquivo.
import { DEFAULT_MACHINE } from './core/program.js';

const K_ATUAL = 'pesponto:atual';
const K_LISTA = 'pesponto:biblioteca';
const K_MAQ = 'pesponto:maquina';        // formato antigo (uma máquina só)
const K_MAQS = 'pesponto:maquinas';      // lista de máquinas
const K_MAQ_ATIVA = 'pesponto:maquinaAtiva';
const K_NUMS = 'pesponto:numeros';       // números de programa já exportados
const K_SCAN = 'pesponto:scanner';       // calibração do scanner (mm por pixel em X e Y)
export const VERSAO_APP = 'v17';
export const NOME_PADRAO = 'Novo programa';

const novoId = () => 'pj' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export function novoProjeto(nome = NOME_PADRAO) {
  return { formato: 1, id: novoId(), nome, numero: String(proximoNumero()), criado: new Date().toISOString(), pieces: [], layout: [], machine: carregarMaquina() };
}
// identificação fixa de um projeto (projetos antigos não tinham: deriva do nome + data de criação, sempre igual)
function idDe(p) {
  if (p.id) return p.id;
  const base = `${p.nome || ''}|${p.criado || p.salvo || ''}`;
  let h = 0; for (let i = 0; i < base.length; i++) h = (h * 31 + base.charCodeAt(i)) | 0;
  return 'pv' + (h >>> 0).toString(36);
}

const ler = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

// ---- máquinas: cada uma com a própria calibração
export function listarMaquinas() {
  let l = ler(K_MAQS, null);
  if (!l) { // primeira vez ou formato antigo: cria a lista a partir da máquina única
    const antiga = ler(K_MAQ, {});
    l = [{ ...DEFAULT_MACHINE, ...antiga, id: 'maq1' }];
    gravar(K_MAQS, l); gravar(K_MAQ_ATIVA, 'maq1');
  }
  return l.map((m) => ({ ...DEFAULT_MACHINE, ...m }));
}
export function carregarMaquina() {
  const l = listarMaquinas();
  const id = ler(K_MAQ_ATIVA, l[0].id);
  return l.find((m) => m.id === id) || l[0];
}
export function salvarMaquina(m) {
  const l = listarMaquinas();
  const i = l.findIndex((x) => x.id === m.id);
  if (i >= 0) l[i] = m; else l.push(m);
  gravar(K_MAQ_ATIVA, m.id);
  return gravar(K_MAQS, l);
}
export function ativarMaquina(id) { gravar(K_MAQ_ATIVA, id); return carregarMaquina(); }
export function removerMaquina(id) {
  const l = listarMaquinas().filter((m) => m.id !== id);
  if (!l.length) return false;
  gravar(K_MAQS, l); gravar(K_MAQ_ATIVA, l[0].id); return true;
}

export function carregarAtual() {
  const p = ler(K_ATUAL, null);
  return p ? migrar(p) : novoProjeto();
}
export function salvarAtual(p) { return gravar(K_ATUAL, p); }

export function biblioteca() { return ler(K_LISTA, []).map((x) => (x.id ? x : { ...x, id: idDe(x) })); }

// Situação do nome antes de salvar: 'livre', 'mesmo' (é este projeto, só atualiza) ou 'outro' (outro projeto já usa o nome)
export function conferirNome(p) {
  const nome = (p.nome || '').trim();
  const outro = biblioteca().find((x) => x.nome === nome && x.id !== idDe(p));
  return outro ? { situacao: 'outro', outro } : { situacao: biblioteca().some((x) => x.id === idDe(p)) ? 'mesmo' : 'livre' };
}
// nome livre na biblioteca: "Nome (2)", "Nome (3)"...
export function nomeLivre(nome) {
  const usados = new Set(biblioteca().map((x) => x.nome));
  if (!usados.has(nome)) return nome;
  let k = 2; while (usados.has(`${nome} (${k})`)) k++;
  return `${nome} (${k})`;
}
// modo: 'atualizar' (padrão: grava este projeto pelo id) | 'substituir' (apaga o outro com o mesmo nome) | 'copia' (salva com nome livre)
export function salvarNaBiblioteca(p, modo = 'atualizar') {
  let proj = { ...p, id: idDe(p) };
  let lista = biblioteca().filter((x) => x.id !== proj.id);
  if (modo === 'copia') proj = { ...proj, id: novoId(), nome: nomeLivre(proj.nome) };
  if (modo === 'substituir') lista = lista.filter((x) => x.nome !== proj.nome);
  lista.unshift({ ...proj, salvo: new Date().toISOString() });
  return gravar(K_LISTA, lista) ? { lista, projeto: proj } : null;
}
export function removerDaBiblioteca(id) { const l = biblioteca().filter((x) => x.id !== id); gravar(K_LISTA, l); return l; }

// aceita versões antigas do arquivo, completando o que faltar
export function migrar(p) {
  const m = { formato: 1, numero: '101', pieces: [], layout: [], ...p, machine: { ...DEFAULT_MACHINE, ...(p.machine || {}) } };
  return { ...m, id: idDe(m) };
}

export function backupCompleto() {
  return { app: 'pesponto-borges', versao: VERSAO_APP, data: new Date().toISOString(), maquinas: listarMaquinas(), maquinaAtiva: carregarMaquina().id, atual: ler(K_ATUAL, null), biblioteca: biblioteca(), numeros: numerosUsados(), scanner: perfilScanner() };
}

const mesmoConteudo = (a, b) => JSON.stringify({ ...a, salvo: 0, machine: 0 }) === JSON.stringify({ ...b, salvo: 0, machine: 0 });

// Restaurar NUNCA apaga nada: junta o backup com o que existe.
// Devolve { projetos (novos), copias (versão diferente de um projeto que já existia, entrou como cópia), iguais, numeros }
export function restaurarBackup(obj) {
  if (!obj || (obj.app !== 'pesponto-borges' && !obj.pieces)) throw new Error('Este arquivo não é um backup do Pesponto Borges.');
  if (obj.pieces) { // arquivo de um projeto só: o aberto vai antes para a biblioteca, para não se perder
    const atual = ler(K_ATUAL, null);
    let guardado = null;
    if (atual && atual.pieces?.length) { const r = salvarNaBiblioteca(migrar(atual)); guardado = r ? atual.nome : null; }
    gravar(K_ATUAL, migrar(obj));
    return { projetos: 1, copias: 0, iguais: 0, numeros: 0, guardado };
  }
  // máquinas: junta pelo id, sem apagar as que já existem
  const backupMaqs = obj.maquinas || (obj.maquina ? [{ ...obj.maquina, id: obj.maquina.id || 'maq1' }] : []);
  if (backupMaqs.length) {
    const atuais = listarMaquinas();
    const ids = new Set(atuais.map((m) => m.id));
    gravar(K_MAQS, [...atuais, ...backupMaqs.filter((m) => !ids.has(m.id))]);
  }
  // projeto aberto: se for diferente do aberto agora, o de agora vai antes para a biblioteca
  let guardado = null;
  if (obj.atual) {
    const agora = ler(K_ATUAL, null);
    if (agora && agora.pieces?.length && !mesmoConteudo(migrar(agora), migrar(obj.atual)) && salvarNaBiblioteca(migrar(agora))) guardado = agora.nome;
    gravar(K_ATUAL, migrar(obj.atual));
  }
  // biblioteca: projeto novo entra; o mesmo projeto com conteúdo diferente entra como cópia; igual é ignorado
  let lista = biblioteca();
  let projetos = 0, copias = 0, iguais = 0;
  for (const b of (obj.biblioteca || []).map(migrar)) {
    const ex = lista.find((x) => x.id === b.id);
    if (ex && mesmoConteudo(migrar(ex), b)) { iguais++; continue; }
    const usados = new Set(lista.map((x) => x.nome));
    if (ex) {
      let nome = `${b.nome} (backup ${String(b.salvo || '').slice(0, 10)})`.replace(' ()', '');
      let k = 2; const base = nome; while (usados.has(nome)) nome = `${base} ${k++}`;
      lista.push({ ...b, id: novoId(), nome }); copias++;
    } else {
      let nome = b.nome, k = 2; while (usados.has(nome)) nome = `${b.nome} (${k++})`;
      lista.push({ ...b, nome }); projetos++;
    }
  }
  gravar(K_LISTA, lista);
  // números de programa já usados: junta (o mais antigo de cada número fica)
  const nums = numerosUsados(); let numeros = 0;
  for (const [k, v] of Object.entries(obj.numeros || {})) if (!nums[k]) { nums[k] = v; numeros++; }
  gravar(K_NUMS, nums);
  // calibração do scanner: só entra se ainda não houver uma aqui
  if (obj.scanner && !perfilScanner()) gravar(K_SCAN, obj.scanner);
  return { projetos, copias, iguais, numeros, guardado };
}

export function baixar(nomeArquivo, conteudo, tipo = 'application/octet-stream') {
  const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nomeArquivo; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ---- Números de programa já usados (para não gravar por cima de outro programa no painel) ----
export function numerosUsados() { return ler(K_NUMS, {}); }
export function registrarNumero(num, nome) { const n = numerosUsados(); n[String(num)] = { nome: nome || '', data: new Date().toISOString().slice(0, 10) }; gravar(K_NUMS, n); }
export function proximoNumero(desde = 101) { const n = numerosUsados(); let k = Math.max(desde, ...Object.keys(n).map(Number).filter((x) => x > 0)) ; while (n[String(k)]) k++; return k; }

// ---- Calibração do scanner: {dpi, x, y (mm por pixel), data, nome} ----
export function perfilScanner() { return ler(K_SCAN, null); }
export function salvarPerfilScanner(p) { return gravar(K_SCAN, p); }
export function apagarPerfilScanner() { try { localStorage.removeItem(K_SCAN); } catch { /* sem acesso */ } }
