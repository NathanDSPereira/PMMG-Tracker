// Único ponto da aplicação que acessa o LocalStorage (documento, seção 8.3).
// Para migrar para uma API REST, substitua este arquivo e os serviços que o usam.
import { SCHEMA_VERSION } from '../data/config.js';

const avisos = new Set();

function armazenamento() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function disponivel() {
  const s = armazenamento();
  if (!s) return false;
  try {
    s.setItem('pmmg_tracker_teste', '1');
    s.removeItem('pmmg_tracker_teste');
    return true;
  } catch {
    // Sem espaço para gravar ainda permite ler o que já existe.
    return s.length > 0;
  }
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
    try {
      if (bruto !== null) s.setItem(`${chave}_corrompido`, bruto);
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
    if (!e.key || e.key.startsWith('pmmg_tracker_')) callback();
  };
  window.addEventListener('storage', ouvir);
  return () => window.removeEventListener('storage', ouvir);
}
