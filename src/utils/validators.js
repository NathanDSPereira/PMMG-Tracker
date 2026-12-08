import { hoje, isDataValida } from './dates.js';
import { normalizar } from './formatters.js';

const vazio = (v) => v === '' || v === null || v === undefined;
const inteiroNaoNegativo = (v) => Number.isInteger(v) && v >= 0;
const numero = (v) => (vazio(v) ? NaN : Number(v));

// Converte os valores do formulário para os tipos gravados.
export function normalizarRegistro(e) {
  const semQuestoes = Boolean(e.semQuestoes);
  return {
    data: e.data,
    materiaId: e.materiaId,
    assuntoId: e.assuntoId || null,
    banca: String(e.banca ?? '').trim(),
    totalQuestoes: semQuestoes ? 0 : numero(e.totalQuestoes),
    acertos: semQuestoes ? 0 : numero(e.acertos),
    tempoEstudo: vazio(e.tempoEstudo) ? 0 : numero(e.tempoEstudo),
    observacoes: String(e.observacoes ?? '').trim(),
  };
}

// Retorna { campo: mensagem }. Objeto vazio = registro válido (regras da seção 5.2).
export function validarRegistro(entrada, { materias, assuntos }, ref = hoje()) {
  const r = normalizarRegistro(entrada);
  const erros = {};
  if (!isDataValida(r.data)) erros.data = 'Informe uma data válida.';
  else if (r.data > ref) erros.data = 'A data não pode ser no futuro.';
  if (!materias.some((m) => m.id === r.materiaId)) erros.materiaId = 'Selecione uma matéria cadastrada.';
  if (r.assuntoId && !assuntos.some((a) => a.id === r.assuntoId && a.materiaId === r.materiaId)) {
    erros.assuntoId = 'Este assunto não pertence à matéria selecionada.';
  }
  if (!inteiroNaoNegativo(r.tempoEstudo)) erros.tempoEstudo = 'Informe o tempo em minutos inteiros (0 ou mais).';
  if (entrada.semQuestoes) {
    if (!erros.tempoEstudo && r.tempoEstudo === 0) erros.tempoEstudo = 'Sem questões, informe o tempo de estudo.';
  } else {
    if (!Number.isInteger(r.totalQuestoes) || r.totalQuestoes <= 0) {
      erros.totalQuestoes = 'O total de questões deve ser um número inteiro maior que zero.';
    }
    if (!inteiroNaoNegativo(r.acertos)) erros.acertos = 'Informe os acertos (número inteiro, não negativo).';
    else if (!erros.totalQuestoes && r.acertos > r.totalQuestoes) {
      erros.acertos = 'Os acertos não podem superar o total de questões.';
    }
  }
  return erros;
}

export function validarNome(nome, existentes, idAtual) {
  const n = normalizar(nome);
  if (!n) return 'Informe um nome.';
  if (existentes.some((x) => x.id !== idAtual && normalizar(x.nome) === n)) return 'Já existe um item com esse nome.';
  return null;
}

const texto = (v) => typeof v === 'string' && v.trim() !== '';
const idsUnicos = (lista) => new Set(lista.map((x) => x.id)).size === lista.length;

// Valida um backup antes de importar (seção 10). Lança Error se inválido.
export function validarBackup(obj, schemaVersion) {
  const falha = (msg) => {
    throw new Error(`Backup inválido: ${msg}`);
  };
  if (!obj || typeof obj !== 'object' || obj.app !== 'pmmg-tracker') falha('o arquivo não é um backup do PMMG Tracker.');
  if (!Number.isInteger(obj.schemaVersion) || obj.schemaVersion < 1) falha('versão de estrutura ausente.');
  if (obj.schemaVersion > schemaVersion) falha('foi gerado por uma versão mais nova do sistema.');
  const { materias, assuntos, registros } = obj.dados || {};
  if (![materias, assuntos, registros].every(Array.isArray)) falha('faltam matérias, assuntos ou registros.');
  if (![materias, assuntos, registros].every((l) => l.every((x) => x && texto(x.id)) && idsUnicos(l))) {
    falha('há itens sem identificador ou com identificador repetido.');
  }
  if (!materias.every((m) => texto(m.nome))) falha('há matéria sem nome.');
  const idsMateria = new Set(materias.map((m) => m.id));
  if (!assuntos.every((a) => texto(a.nome) && idsMateria.has(a.materiaId))) falha('há assunto sem nome ou sem matéria.');
  const materiaDoAssunto = new Map(assuntos.map((a) => [a.id, a.materiaId]));
  registros.forEach((r, i) => {
    const ok =
      isDataValida(r.data) &&
      idsMateria.has(r.materiaId) &&
      (!r.assuntoId || materiaDoAssunto.get(r.assuntoId) === r.materiaId) &&
      inteiroNaoNegativo(r.totalQuestoes) &&
      inteiroNaoNegativo(r.acertos) &&
      r.acertos <= r.totalQuestoes &&
      inteiroNaoNegativo(r.tempoEstudo) &&
      (r.totalQuestoes > 0 || r.tempoEstudo > 0);
    if (!ok) falha(`o registro nº ${i + 1} está inconsistente.`);
  });
  return {
    materias: materias.map((m) => ({
      id: m.id, nome: m.nome.trim(), descricao: String(m.descricao ?? ''), ativa: m.ativa !== false, createdAt: String(m.createdAt ?? ''),
    })),
    assuntos: assuntos.map((a) => ({
      id: a.id, materiaId: a.materiaId, nome: a.nome.trim(), descricao: String(a.descricao ?? ''), ativa: a.ativa !== false, createdAt: String(a.createdAt ?? ''),
    })),
    registros: registros.map((r) => ({
      id: r.id, data: r.data, materiaId: r.materiaId, assuntoId: r.assuntoId || null, banca: String(r.banca ?? ''),
      totalQuestoes: r.totalQuestoes, acertos: r.acertos, tempoEstudo: r.tempoEstudo, observacoes: String(r.observacoes ?? ''),
      createdAt: String(r.createdAt ?? ''), updatedAt: String(r.updatedAt ?? ''),
    })),
  };
}
