// Único ponto da aplicação que acessa o LocalStorage (documento, seção 8.3).
// Para migrar para uma API REST, substitua este arquivo e os serviços que o usam.
import { KEYS, SCHEMA_VERSION } from '../data/config.js';

const avisos = new Set();

// Chaves sincronizadas entre abas, derivadas de KEYS (F44) em vez de um prefixo literal.
const CHAVES_SINCRONIZADAS = new Set(Object.values(KEYS));

// A gravação de teste serve só para detectar bloqueio e acontece uma única vez
// por sessão, nunca durante o ciclo de carga (F11).
const CHAVE_TESTE = 'pmmg_tracker_teste';
let armazenamentoVerificado;

function armazenamento() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function disponivel() {
  if (armazenamentoVerificado !== undefined) return armazenamentoVerificado;
  const s = armazenamento();
  if (!s) {
    armazenamentoVerificado = false;
    return armazenamentoVerificado;
  }
  try {
    s.setItem(CHAVE_TESTE, '1');
    s.removeItem(CHAVE_TESTE);
    armazenamentoVerificado = true;
  } catch {
    // Sem espaço para gravar ainda permite ler o que já existe.
    armazenamentoVerificado = s.length > 0;
  }
  return armazenamentoVerificado;
}

export function ler(chave, padrao) {
  const s = armazenamento();
  if (!s) return padrao;
  let bruto = null;
  try {
    bruto = s.getItem(chave);
    if (bruto === null) return padrao;
    const envelope = JSON.parse(bruto);
    if (!envelope || typeof envelope.version !== 'number' || envelope.data === undefined) throw new Error('formato');
    if (envelope.version > SCHEMA_VERSION) throw new Error('versão');
    if (Array.isArray(padrao) && !Array.isArray(envelope.data)) throw new Error('formato');
    return envelope.data;
  } catch {
    // Preserva o conteúdo ilegível para recuperação manual antes de qualquer sobrescrita.
    // Só grava quando a cópia ainda não existe ou mudou: reler não gera novas escritas (F14).
    try {
      if (bruto !== null) {
        const copia = `${chave}_corrompido`;
        if (s.getItem(copia) !== bruto) s.setItem(copia, bruto);
      }
    } catch { /* sem espaço: o original continua na chave */ }
    avisos.add(chave);
    return padrao;
  }
}

export function existe(chave) {
  try {
    return armazenamento()?.getItem(chave) != null;
  } catch {
    return false;
  }
}

// Grava várias chaves; se uma falhar, desfaz as anteriores.
export function gravarVarios(entradas) {
  const s = armazenamento();
  if (!s) throw new Error('O armazenamento do navegador está indisponível.');
  const anteriores = [];
  try {
    for (const [chave, dados] of entradas) {
      anteriores.push([chave, s.getItem(chave)]);
      s.setItem(chave, JSON.stringify({ version: SCHEMA_VERSION, data: dados }));
    }
  } catch {
    for (const [chave, valor] of anteriores.reverse()) {
      try {
        if (valor === null) s.removeItem(chave);
        else s.setItem(chave, valor);
      } catch { /* melhor esforço */ }
    }
    throw new Error('Não foi possível salvar. O armazenamento do navegador pode estar cheio ou bloqueado.');
  }
}

export const gravar = (chave, dados) => gravarVarios([[chave, dados]]);
export const chavesComFalha = () => [...avisos];

export function tamanhoEmBytes(chaves) {
  const s = armazenamento();
  if (!s) return 0;
  return chaves.reduce((t, c) => t + (s.getItem(c)?.length ?? 0) * 2, 0);
}

// Avisa quando outra aba altera os dados.
export function observar(callback) {
  if (typeof window === 'undefined') return () => {};
  const ouvir = (e) => {
    // e.key === null indica localStorage.clear() em outra aba; o restante só
    // sincroniza chaves conhecidas, ignorando a chave de teste e cópias _corrompido.
    if (e.key === null || CHAVES_SINCRONIZADAS.has(e.key)) callback();
  };
  window.addEventListener('storage', ouvir);
  return () => window.removeEventListener('storage', ouvir);
}
