// Contrato único de classificação e elegibilidade dos registros (CT-01).
// - não descarta nem corrige dados: apenas classifica e sinaliza;
// - ausência/valor inválido não vira zero: fica fora dos cálculos e marcado;
// - validade do registro (domínio) é separada da elegibilidade por métrica;
// - data futura usa a data local do usuário (nunca UTC).
import { ehDataFutura, hojeLocal, isDataValida } from './dates.js';
import { novoId } from './ids.js';

const SEM_ID = 'sem-id';
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const vazio = (v) => v === '' || v === null || v === undefined;

// Parser único para os campos numéricos do registro. Ausência/invalidez
// continuam representadas por null; nunca são convertidas em zero.
export const normalizarNumero = (valor) => {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (typeof valor === 'string' && valor.trim() !== '') {
    const n = Number(valor);
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

// Só um id string não vazio conta como identidade. O valor bruto continua no storage.
// O id original é preservado para exibição, _key e persistência.
export const idDeRegistro = (bruto) =>
  bruto && typeof bruto === 'object' && typeof bruto.id === 'string' && bruto.id.trim() !== '' ? bruto.id : null;

// Chave canônica usada apenas para comparar identidades. Ela nunca é persistida
// e nunca substitui o id original: "r1" e " r1 " são a mesma identidade lógica.
export const chaveIdentidade = (id) =>
  typeof id === 'string' && id.trim() !== '' ? id.trim() : null;

const timestampValido = (valor) =>
  vazio(valor) || (typeof valor === 'string' && ISO_TIMESTAMP.test(valor) && !Number.isNaN(Date.parse(valor)));

function listarProblema(problemas, campo, mensagem) {
  problemas.push({ campo, mensagem });
}

function avaliarNumerico(problemas, campo, mensagemBase, valor) {
  const n = normalizarNumero(valor);
  if (n === null) {
    listarProblema(problemas, campo, `${mensagemBase} ausente ou inválido`);
    return null;
  }
  if (!Number.isInteger(n)) listarProblema(problemas, campo, `${mensagemBase} não inteiro`);
  if (n < 0) listarProblema(problemas, campo, `${mensagemBase} negativo`);
  return n;
}

/**
 * Classifica um registro bruto.
 * @returns {{
 *   problemas: {campo: string, mensagem: string}[],
 *   problemasIdentidade: {campo: string, mensagem: string}[],
 *   valido: boolean,
 *   elegivelQuestoes: boolean,
 *   elegivelTempo: boolean,
 *   valores: {totalQuestoes: number|null, acertos: number|null, tempoEstudo: number|null}
 * }}
 */
export function avaliarRegistro(bruto, { materias = [], assuntos = [] } = {}, ref = hojeLocal()) {
  const problemas = [];
  const problemasIdentidade = [];
  const base = bruto && typeof bruto === 'object' && !Array.isArray(bruto) ? bruto : null;

  if (!base) listarProblema(problemas, 'registro', 'registro não é um objeto');

  const id = idDeRegistro(base);
  if (!id) {
    const temId = base && !vazio(base.id);
    listarProblema(problemasIdentidade, 'id', temId ? 'identificador com tipo inválido' : 'identificador ausente');
  }
  if (!timestampValido(base?.createdAt)) listarProblema(problemasIdentidade, 'createdAt', 'timestamp inválido');
  if (!timestampValido(base?.updatedAt)) listarProblema(problemasIdentidade, 'updatedAt', 'timestamp inválido');

  const data = base?.data;
  if (!isDataValida(data)) listarProblema(problemas, 'data', 'data inválida');
  else if (ehDataFutura(data, ref)) listarProblema(problemas, 'data', 'data futura');

  const idsMateria = new Set(materias.map((m) => m?.id).filter(Boolean));
  const materiaDoAssunto = new Map(assuntos.map((a) => [a?.id, a?.materiaId]));
  const materiaId = typeof base?.materiaId === 'string' ? base.materiaId : '';
  if (!materiaId) listarProblema(problemas, 'materiaId', 'matéria ausente');
  else if (!idsMateria.has(materiaId)) listarProblema(problemas, 'materiaId', 'matéria não encontrada');

  const assuntoBruto = base?.assuntoId;
  if (!vazio(assuntoBruto)) {
    if (typeof assuntoBruto !== 'string') listarProblema(problemas, 'assuntoId', 'assunto com tipo inválido');
    else if (!materiaDoAssunto.has(assuntoBruto)) listarProblema(problemas, 'assuntoId', 'assunto não encontrado');
    else if (materiaDoAssunto.get(assuntoBruto) !== materiaId) listarProblema(problemas, 'assuntoId', 'assunto de outra matéria');
  }

  const totalQuestoes = avaliarNumerico(problemas, 'totalQuestoes', 'total de questões', base?.totalQuestoes);
  const acertos = avaliarNumerico(problemas, 'acertos', 'acertos', base?.acertos);
  const tempoEstudo = avaliarNumerico(problemas, 'tempoEstudo', 'tempo de estudo', base?.tempoEstudo);

  if (totalQuestoes !== null && acertos !== null && acertos > totalQuestoes) {
    listarProblema(problemas, 'acertos', 'acertos maiores que o total');
  }

  // Invariante 6.6: um registro precisa ter questões ou tempo de estudo.
  // Estudo sem questões (0/0) continua válido quando há tempo.
  // Valores desconhecidos também não comprovam a invariante.
  if ((totalQuestoes === null || totalQuestoes === 0) && (tempoEstudo === null || tempoEstudo === 0)) {
    listarProblema(problemas, 'registro', 'sem questões e sem tempo de estudo');
  }

  const valido = problemas.length === 0;
  return {
    problemas,
    problemasIdentidade,
    valido,
    elegivelQuestoes: valido && totalQuestoes !== null && totalQuestoes > 0,
    elegivelTempo: valido,
    valores: { totalQuestoes, acertos, tempoEstudo },
  };
}

/**
 * Classifica uma lista preservando quantidade e ordem.
 * A `_key` identifica a ocorrência apenas em runtime e nunca deve ser persistida.
 */
export function classificarRegistros(lista, ctx = {}, ref = hojeLocal()) {
  const brutos = Array.isArray(lista) ? lista : [];
  const snapshotId = novoId();
  const contagemId = new Map();
  for (const bruto of brutos) {
    const chave = chaveIdentidade(bruto?.id);
    if (chave) contagemId.set(chave, (contagemId.get(chave) || 0) + 1);
  }

  const avaliacoes = brutos.map((bruto, indice) => {
    const id = idDeRegistro(bruto);
    const avaliacao = avaliarRegistro(bruto, ctx, ref);
    const problemasIdentidade = [...avaliacao.problemasIdentidade];
    const chave = chaveIdentidade(bruto?.id);
    if (chave && (contagemId.get(chave) ?? 0) > 1) {
      listarProblema(problemasIdentidade, 'id', 'identificador repetido');
    }
    return {
      indice,
      id,
      _key: `${snapshotId}:${indice}:${id ?? SEM_ID}`,
      ...avaliacao,
      problemasIdentidade,
    };
  });

  const problemas = [];
  for (const avaliacao of avaliacoes) {
    const detalhes = [...avaliacao.problemas, ...avaliacao.problemasIdentidade];
    if (!detalhes.length) continue;
    problemas.push({
      indice: avaliacao.indice,
      id: avaliacao.id,
      _key: avaliacao._key,
      valido: avaliacao.valido,
      motivos: detalhes.map((p) => p.mensagem),
      detalhes: avaliacao.problemas,
      problemasIdentidade: avaliacao.problemasIdentidade,
    });
  }

  const resumo = {
    total: avaliacoes.length,
    validos: avaliacoes.filter((a) => a.valido).length,
    comProblemas: problemas.length,
    elegiveisQuestoes: avaliacoes.filter((a) => a.elegivelQuestoes).length,
    elegiveisTempo: avaliacoes.filter((a) => a.elegivelTempo).length,
  };
  resumo.preservadosSemCalculo = resumo.total - resumo.validos;

  return { avaliacoes, problemas, resumo };
}
