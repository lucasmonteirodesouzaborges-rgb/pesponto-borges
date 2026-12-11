// Guarda os projetos no próprio aparelho (navegador) e faz backup/restauração em arquivo.
import { DEFAULT_MACHINE } from './core/program.js';

const K_ATUAL = 'pesponto:atual';
const K_LISTA = 'pesponto:biblioteca';
const K_MAQ = 'pesponto:maquina';
export const VERSAO_APP = 'v1';

export function novoProjeto(nome = 'Novo programa') {
  return { formato: 1, nome, numero: '101', criado: new Date().toISOString(), pieces: [], layout: [], machine: carregarMaquina() };
}

const ler = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export function carregarMaquina() { return { ...DEFAULT_MACHINE, ...ler(K_MAQ, {}) }; }
export function salvarMaquina(m) { return gravar(K_MAQ, m); }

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
  return { app: 'pesponto-borges', versao: VERSAO_APP, data: new Date().toISOString(), maquina: carregarMaquina(), atual: ler(K_ATUAL, null), biblioteca: biblioteca() };
}

export function restaurarBackup(obj) {
  if (!obj || (obj.app !== 'pesponto-borges' && !obj.pieces)) throw new Error('Este arquivo não é um backup do Pesponto Borges.');
  if (obj.pieces) { gravar(K_ATUAL, migrar(obj)); return { projetos: 1 }; } // arquivo de um projeto só
  if (obj.maquina) gravar(K_MAQ, obj.maquina);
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
