import { hojeLocal, isDataValida } from './dates.js';
import { normalizar } from './formatters.js';
import { avaliarRegistro, classificarRegistros, normalizarNumero } from './registroRegras.js';

const inteiroNaoNegativo = (v) => Number.isInteger(v) && v >= 0;

// Converte os valores do formulário para os tipos gravados.
// O mesmo parser da leitura é usado aqui: vazio/inválido vira null, nunca 0.
export function normalizarRegistro(e) {
  const semQuestoes = Boolean(e.semQuestoes);
  return {
    data: e.data,
    materiaId: e.materiaId,
    assuntoId: e.assuntoId || null,
    banca: String(e.banca ?? '').trim(),
    totalQuestoes: semQuestoes ? 0 : normalizarNumero(e.totalQuestoes),
    acertos: semQuestoes ? 0 : normalizarNumero(e.acertos),
    tempoEstudo: normalizarNumero(e.tempoEstudo),
    observacoes: String(e.observacoes ?? '').trim(),
  };
}

// Converte um registro (lido, com `_bruto`) para o estado do formulário.
// Usa o valor bruto para não transformar ausência/valor inválido em 0:
// - numérico ausente ou inválido fica vazio (''), nunca '0';
// - zero explícito permanece '0';
// - "sem questões" só quando o total bruto é explicitamente 0.
export function registroParaFormulario(registro) {
  const bruto = registro?._bruto ?? registro ?? {};
  const numero = (valor) => {
    const n = normalizarNumero(valor);
    return n === null ? '' : String(n);
  };
  const totalBruto = normalizarNumero(bruto?.totalQuestoes);
  const semQuestoes = totalBruto === 0;
  return {
    data: registro?.data ?? '',
    materiaId: registro?.materiaId ?? '',
    assuntoId: registro?.assuntoId || '',
    banca: registro?.banca ?? '',
    observacoes: registro?.observacoes ?? '',
    semQuestoes,
    totalQuestoes: semQuestoes ? '' : numero(bruto?.totalQuestoes),
    acertos: semQuestoes ? '' : numero(bruto?.acertos),
    tempoEstudo: numero(bruto?.tempoEstudo),
  };
}

// Retorna { campo: mensagem }. Objeto vazio = registro válido (regras da seção 5.2).
// Usa o mesmo contrato de `avaliarRegistro`, acrescentando apenas as mensagens de formulário.
export function validarRegistro(entrada, { materias, assuntos }, ref = hojeLocal()) {
  const r = normalizarRegistro(entrada);
  const avaliacao = avaliarRegistro(r, { materias, assuntos }, ref);
  const erros = {};
  const registrar = (campo, mensagem) => {
    if (!erros[campo]) erros[campo] = mensagem;
  };

  for (const problema of avaliacao.problemas) {
    switch (problema.campo) {
      case 'data':
        registrar('data', problema.mensagem === 'data futura' ? 'A data não pode ser no futuro.' : 'Informe uma data válida.');
        break;
      case 'materiaId':
        registrar('materiaId', 'Selecione uma matéria cadastrada.');
        break;
      case 'assuntoId':
        registrar('assuntoId', 'Este assunto não pertence à matéria selecionada.');
        break;
      case 'totalQuestoes':
        registrar('totalQuestoes', 'O total de questões deve ser um número inteiro maior que zero.');
        break;
      case 'acertos':
        registrar(
          'acertos',
          problema.mensagem === 'acertos maiores que o total'
            ? 'Os acertos não podem superar o total de questões.'
            : 'Informe os acertos (número inteiro, não negativo).',
        );
        break;
      case 'tempoEstudo':
        registrar('tempoEstudo', 'Informe o tempo de estudo em minutos inteiros (0 ou mais).');
        break;
      case 'registro':
        if (problema.mensagem === 'sem questões e sem tempo de estudo') {
          registrar('tempoEstudo', 'Sem questões, informe o tempo de estudo.');
        }
        break;
      default:
        break;
    }
  }

  // Regra específica do formulário: sem a marcação "apenas estudo", o total precisa ser > 0.
  if (!entrada.semQuestoes) {
    const total = Number(r.totalQuestoes);
    if (!Number.isInteger(total) || total <= 0) {
      registrar('totalQuestoes', 'O total de questões deve ser um número inteiro maior que zero.');
    }
  } else if (r.tempoEstudo === 0) {
    registrar('tempoEstudo', 'Sem questões, informe o tempo de estudo.');
  }

  return erros;
}

// Política de leitura de registros (T-02 / F12, evoluída na CT-01):
// - nenhum registro é descartado: quantidade e ordem são preservadas;
// - a classificação decide validade/elegibilidade e sinaliza cada campo;
// - campos internos (_key/_valido/_elegivel/_bruto...) existem só em runtime e nunca
//   são gravados no LocalStorage;
// - `_bruto` guarda a referência do registro original para a edição não inventar 0.
// - id ausente continua ausente (não é fabricado como __sem_id_N).
// A exibição mantém coerções seguras; ausência de campo numérico ainda aparece
// como 0 nesta etapa — a troca para null faz parte da CT-04.
export function normalizarRegistrosLidos(lista, { materias = [], assuntos = [] } = {}, ref = hojeLocal()) {
  const brutos = Array.isArray(lista) ? lista : [];
  const { avaliacoes, problemas, resumo } = classificarRegistros(brutos, { materias, assuntos }, ref);

  const texto = (valor) => {
    if (valor === null || valor === undefined || typeof valor === 'string') return String(valor ?? '');
    if (typeof valor === 'number' || typeof valor === 'boolean') return String(valor);
    return '';
  };

  const registros = brutos.map((bruto, indice) => {
    const base = bruto && typeof bruto === 'object' && !Array.isArray(bruto) ? bruto : null;
    const avaliacao = avaliacoes[indice];
    const registro = {
      ...base,
      data: typeof base?.data === 'string' ? base.data : '',
      materiaId: typeof base?.materiaId === 'string' ? base.materiaId : '',
      assuntoId: typeof base?.assuntoId === 'string' && base.assuntoId ? base.assuntoId : null,
      banca: texto(base?.banca),
      totalQuestoes: avaliacao.valores.totalQuestoes ?? 0,
      acertos: avaliacao.valores.acertos ?? 0,
      tempoEstudo: avaliacao.valores.tempoEstudo ?? 0,
      observacoes: texto(base?.observacoes),
      createdAt: typeof base?.createdAt === 'string' ? base.createdAt : '',
      updatedAt: typeof base?.updatedAt === 'string' ? base.updatedAt : '',
      _key: avaliacao._key,
      _valido: avaliacao.valido,
      _elegivelQuestoes: avaliacao.elegivelQuestoes,
      _elegivelTempo: avaliacao.elegivelTempo,
      _bruto: base,
    };
    if (avaliacao.id) registro.id = avaliacao.id;
    else delete registro.id;
    return registro;
  });

  return { registros, problemas, resumo };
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
