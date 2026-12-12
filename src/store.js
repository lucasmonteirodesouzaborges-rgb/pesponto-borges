// Guarda os projetos no próprio aparelho (navegador) e faz backup/restauração em arquivo.
import { DEFAULT_MACHINE } from './core/program.js';

const K_ATUAL = 'pesponto:atual';
const K_LISTA = 'pesponto:biblioteca';
const K_MAQ = 'pesponto:maquina';        // formato antigo (uma máquina só)
const K_MAQS = 'pesponto:maquinas';      // lista de máquinas
const K_MAQ_ATIVA = 'pesponto:maquinaAtiva';
export const VERSAO_APP = 'v14';

export function novoProjeto(nome = 'Novo programa') {
  return { formato: 1, nome, numero: String(proximoNumero()), criado: new Date().toISOString(), pieces: [], layout: [], machine: carregarMaquina() };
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

export function biblioteca() { return ler(K_LISTA, []); }
export function salvarNaBiblioteca(p) {
  const lista = biblioteca().filter((x) => x.nome !== p.nome);
  lista.unshift({ ...p, salvo: new Date().toISOString() });
  return gravar(K_LISTA, lista) ? lista : null;
}
export function removerDaBiblioteca(nome) { const l = biblioteca().filter((x) => x.nome !== nome); gravar(K_LISTA, l); return l; }

// aceita versões antigas do arquivo, completando o que faltar
export function migrar(p) {
  return { formato: 1, numero: '101', pieces: [], layout: [], ...p, machine: { ...DEFAULT_MACHINE, ...(p.machine || {}) } };
}

export function backupCompleto() {
  return { app: 'pesponto-borges', versao: VERSAO_APP, data: new Date().toISOString(), maquinas: listarMaquinas(), maquinaAtiva: carregarMaquina().id, atual: ler(K_ATUAL, null), biblioteca: biblioteca() };
}

export function restaurarBackup(obj) {
  if (!obj || (obj.app !== 'pesponto-borges' && !obj.pieces)) throw new Error('Este arquivo não é um backup do Pesponto Borges.');
  if (obj.pieces) { gravar(K_ATUAL, migrar(obj)); return { projetos: 1 }; } // arquivo de um projeto só
  // máquinas: junta pelo id, sem apagar as que já existem
  const backupMaqs = obj.maquinas || (obj.maquina ? [{ ...obj.maquina, id: obj.maquina.id || 'maq1' }] : []);
  if (backupMaqs.length) {
    const atuais = listarMaquinas();
    const ids = new Set(atuais.map((m) => m.id));
    gravar(K_MAQS, [...atuais, ...backupMaqs.filter((m) => !ids.has(m.id))]);
  }
  if (obj.atual) gravar(K_ATUAL, migrar(obj.atual));
  // junta a biblioteca do backup com a atual, sem apagar o que já existe
  const atual = biblioteca();
  const nomes = new Set(atual.map((x) => x.nome));
  const novos = (obj.biblioteca || []).filter((x) => !nomes.has(x.nome)).map(migrar);
  gravar(K_LISTA, [...atual, ...novos]);
  return { projetos: novos.length };
}

export function baixar(nomeArquivo, conteudo, tipo = 'application/octet-stream') {
  const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nomeArquivo; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ---- Números de programa já usados (para não gravar por cima de outro programa no painel) ----
const K_NUMS = 'pesponto:numeros';
export function numerosUsados() { return ler(K_NUMS, {}); }
export function registrarNumero(num, nome) { const n = numerosUsados(); n[String(num)] = { nome: nome || '', data: new Date().toISOString().slice(0, 10) }; gravar(K_NUMS, n); }
export function proximoNumero(desde = 101) { const n = numerosUsados(); let k = Math.max(desde, ...Object.keys(n).map(Number).filter((x) => x > 0)) ; while (n[String(k)]) k++; return k; }
