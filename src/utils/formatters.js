import { parseISO } from './dates.js';

const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export const formatNumero = (n) => (n === null || n === undefined ? '—' : inteiro.format(n));
export const formatDecimal = (n) => (n === null || n === undefined ? '—' : decimal.format(n));
export const formatPercent = (n) => (n === null || n === undefined ? '—' : `${decimal.format(n)}%`);
export const formatData = (iso) => parseISO(iso).toLocaleDateString('pt-BR');
export const formatDataCurta = (iso) => parseISO(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

export function formatTempo(min) {
  if (!min) return '0 min';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')} min` : `${h} h`;
}

export function formatBloco(inicio, granularidade) {
  if (granularidade === 'mes') {
    return parseISO(inicio).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '').replace(' de ', '/');
  }
  return formatDataCurta(inicio);
}

// Para comparar textos ignorando acentos e maiúsculas.
export const normalizar = (s) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
