// Todos os cálculos estatísticos ficam centralizados aqui (documento, seções 6 e 13).
import { addDias, diffDias, hoje, inicioMes, inicioSemana, isDataValida, parseISO, toISO } from './dates.js';

const numeroFinito = (v) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};

export const calcularErros = (total, acertos) => total - acertos;
// null = sem questões, logo sem aproveitamento (regra 6.6).
export const calcularAproveitamento = (total, acertos) => (total > 0 ? (acertos / total) * 100 : null);
export const calcularPercentualErros = (total, acertos) =>
  total > 0 ? (calcularErros(total, acertos) / total) * 100 : null;

// Aproveitamento agregado = soma dos acertos / soma das questões (regra 6.4).
export function resumir(registros) {
  const lista = Array.isArray(registros) ? registros : [];
  let questoes = 0;
  let acertos = 0;
  let tempo = 0;
  let sessoesComQuestoes = 0;
  for (const item of lista) {
    const r = item ?? {};
    const total = numeroFinito(r.totalQuestoes);
    questoes += total;
    acertos += numeroFinito(r.acertos);
    tempo += numeroFinito(r.tempoEstudo);
    if (total > 0) sessoesComQuestoes += 1;
  }
  return {
    sessoes: lista.length,
    questoes,
    acertos,
    erros: calcularErros(questoes, acertos),
    tempo,
    aproveitamento: calcularAproveitamento(questoes, acertos),
    percentualErros: calcularPercentualErros(questoes, acertos),
    mediaQuestoes: sessoesComQuestoes ? questoes / sessoesComQuestoes : null,
  };
}

export function agrupar(registros, chave) {
  const grupos = new Map();
  for (const r of Array.isArray(registros) ? registros : []) {
    const k = chave(r);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(r);
  }
  return [...grupos].map(([id, lista]) => ({ id, registros: lista, ...resumir(lista) }));
}

export const porMateria = (registros) => agrupar(registros, (r) => r.materiaId);
export const porAssunto = (registros) => agrupar(registros.filter((r) => r.assuntoId), (r) => r.assuntoId);

// Bancas são texto livre: agrupa ignorando maiúsculas e espaços.
const nomeBanca = (r) => String(r?.banca ?? '').trim();
export function porBanca(registros) {
  return agrupar(registros, (r) => nomeBanca(r).toLocaleUpperCase('pt-BR')).map((g) => ({
    ...g,
    nome: nomeBanca(g.registros[0]) || 'Não informada',
  }));
}

// Intervalo { de, ate } de um filtro. null em uma ponta = sem limite.
export function intervaloDoPeriodo(periodo, ref = hoje()) {
  const dias = { '7d': 7, '30d': 30, '90d': 90 }[periodo.tipo];
  if (dias) return { de: addDias(ref, -(dias - 1)), ate: ref };
  if (periodo.tipo === 'personalizado') return { de: periodo.de || null, ate: periodo.ate || null };
  return { de: null, ate: null };
}

export const filtrarPorIntervalo = (registros, { de, ate }) =>
  registros.filter((r) => (!de || r.data >= de) && (!ate || r.data <= ate));

// Janela de mesma duração imediatamente anterior.
export function intervaloAnterior({ de, ate }) {
  if (!de || !ate || de > ate) return null;
  const fim = addDias(de, -1);
  return { de: addDias(fim, -diffDias(de, ate)), ate: fim };
}

export function granularidadeAuto(de, ate) {
  const dias = diffDias(de, ate) + 1;
  if (dias <= 31) return 'dia';
  return dias <= 183 ? 'semana' : 'mes';
}

const inicioDoBloco = (data, g) => (g === 'semana' ? inicioSemana(data) : g === 'mes' ? inicioMes(data) : data);

function proximoBloco(inicio, g) {
  if (g === 'mes') {
    const d = parseISO(inicio);
    d.setMonth(d.getMonth() + 1);
    return toISO(d);
  }
  return addDias(inicio, g === 'semana' ? 7 : 1);
}

// Série contínua (inclui blocos sem estudo) para os gráficos temporais.
export function serieTemporal(registros, intervalo = {}, granularidade = 'auto') {
  // Registros sem data válida não entram na série, mas continuam preservados na lista.
  const lista = (Array.isArray(registros) ? registros : []).filter((r) => isDataValida(r?.data));
  const datas = lista.map((r) => r.data).sort();
  const de = intervalo.de || datas[0];
  const ultima = datas[datas.length - 1];
  const ate = intervalo.ate || (ultima > hoje() ? ultima : hoje());
  if (!de || de > ate) return { granularidade: 'dia', pontos: [] };
  const g = granularidade === 'auto' ? granularidadeAuto(de, ate) : granularidade;
  const grupos = new Map(agrupar(lista, (r) => inicioDoBloco(r.data, g)).map((x) => [x.id, x]));
  const pontos = [];
  for (let b = inicioDoBloco(de, g); b <= ate; b = proximoBloco(b, g)) {
    pontos.push({ inicio: b, ...(grupos.get(b) || resumir([])) });
  }
  return { granularidade: g, pontos };
}

// Diferença em pontos percentuais entre dois resumos.
export const variacaoAproveitamento = (atual, anterior) =>
  atual.aproveitamento === null || anterior.aproveitamento === null
    ? null
    : atual.aproveitamento - anterior.aproveitamento;
