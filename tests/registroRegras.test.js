// CT-01 — contrato único de classificação e elegibilidade dos registros.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  get length() { return mem.size; },
};

const { KEYS, SCHEMA_VERSION } = await import('../src/data/config.js');
const D = await import('../src/utils/dates.js');
const G = await import('../src/utils/registroRegras.js');
const V = await import('../src/utils/validators.js');
const R = await import('../src/services/registroService.js');

const gravar = (chave, dados) => mem.set(chave, JSON.stringify({ version: SCHEMA_VERSION, data: dados }));
const campos = (avaliacao) => avaliacao.problemas.map((p) => p.campo);

const REF = '2026-12-07';
const materias = [
  { id: 'm1', nome: 'Português', ativa: true },
  { id: 'm2', nome: 'Matemática', ativa: false },
];
const assuntos = [{ id: 'a1', materiaId: 'm1', nome: 'Crase', ativa: true }];
const ctx = { materias, assuntos };

const base = (extra = {}) => ({
  id: 'r1', data: '2026-12-01', materiaId: 'm1', assuntoId: 'a1', banca: 'FGV',
  totalQuestoes: 40, acertos: 32, tempoEstudo: 60, observacoes: '',
  createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', ...extra,
});

beforeEach(() => mem.clear());

test('data futura usa a data local do usuário, sem UTC', () => {
  assert.match(D.hojeLocal(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(D.hojeLocal(), D.toISO(new Date()));
  assert.equal(D.ehDataFutura('2026-12-07', REF), false, 'o próprio dia não é futuro');
  assert.equal(D.ehDataFutura('2026-12-08', REF), true);
  assert.equal(D.ehDataFutura('2026-02-30', REF), false, 'data inválida não é tratada como futura');
  assert.equal(D.ehDataFutura('2099-01-01', REF), true);
  // Composição local de fim de dia, independente de o UTC já estar no dia seguinte.
  assert.equal(D.toISO(new Date(2026, 11, 7, 23, 30)), '2026-12-07');
});

test('registro válido é válido e elegível nas duas métricas', () => {
  const avaliacao = G.avaliarRegistro(base(), ctx, REF);
  assert.equal(avaliacao.valido, true);
  assert.equal(avaliacao.elegivelQuestoes, true);
  assert.equal(avaliacao.elegivelTempo, true);
  assert.deepEqual(avaliacao.problemas, []);
  assert.deepEqual(avaliacao.problemasIdentidade, []);
});

test('estudo sem questões é válido apenas em tempo/sessões (6.6)', () => {
  const avaliacao = G.avaliarRegistro(base({ totalQuestoes: 0, acertos: 0, tempoEstudo: 30 }), ctx, REF);
  assert.equal(avaliacao.valido, true);
  assert.equal(avaliacao.elegivelQuestoes, false);
  assert.equal(avaliacao.elegivelTempo, true);
  assert.deepEqual(avaliacao.valores, { totalQuestoes: 0, acertos: 0, tempoEstudo: 30 });
});

test('ausência de informação não vira zero', () => {
  const avaliacao = G.avaliarRegistro(base({ totalQuestoes: undefined, acertos: undefined }), ctx, REF);
  assert.equal(avaliacao.valido, false);
  assert.deepEqual(avaliacao.valores, { totalQuestoes: null, acertos: null, tempoEstudo: 60 });
  assert.ok(campos(avaliacao).includes('totalQuestoes'));
  assert.ok(campos(avaliacao).includes('acertos'));
});

test('valores impossíveis invalidam o registro (A1)', () => {
  const casos = [
    { totalQuestoes: -10, acertos: 5 },
    { acertos: -5 },
    { totalQuestoes: 10, acertos: 15 },
    { totalQuestoes: 0, acertos: 10, tempoEstudo: 30 },
    { totalQuestoes: 2.5, acertos: 1 },
    { tempoEstudo: -1 },
  ];
  for (const caso of casos) {
    const avaliacao = G.avaliarRegistro(base(caso), ctx, REF);
    assert.equal(avaliacao.valido, false, JSON.stringify(caso));
    assert.ok(avaliacao.problemas.length > 0, JSON.stringify(caso));
    assert.equal(avaliacao.elegivelQuestoes, false);
    assert.equal(avaliacao.elegivelTempo, false);
  }
});

test('data inválida e data futura invalidam o registro', () => {
  const invalida = G.avaliarRegistro(base({ data: '2026-02-30' }), ctx, REF);
  assert.equal(invalida.valido, false);
  assert.ok(invalida.problemas.some((p) => p.campo === 'data' && p.mensagem === 'data inválida'));

  const futura = G.avaliarRegistro(base({ data: '2026-12-08' }), ctx, REF);
  assert.equal(futura.valido, false);
  assert.ok(futura.problemas.some((p) => p.campo === 'data' && p.mensagem === 'data futura'));

  const hoje = G.avaliarRegistro(base({ data: REF }), ctx, REF);
  assert.equal(hoje.valido, true);

  const distante = G.avaliarRegistro(base({ data: '2099-01-01' }), ctx, REF);
  assert.equal(distante.valido, false);
  assert.ok(distante.problemas.some((p) => p.mensagem === 'data futura'));
});

test('matéria/assunto órfão invalida; item inativo não invalida', () => {
  const materiaOrfa = G.avaliarRegistro(base({ materiaId: 'mX' }), ctx, REF);
  assert.equal(materiaOrfa.valido, false);
  assert.ok(campos(materiaOrfa).includes('materiaId'));

  const assuntoOrfao = G.avaliarRegistro(base({ assuntoId: 'aX' }), ctx, REF);
  assert.equal(assuntoOrfao.valido, false);
  assert.ok(campos(assuntoOrfao).includes('assuntoId'));

  const assuntoDeOutraMateria = G.avaliarRegistro(base({ materiaId: 'm2', assuntoId: 'a1' }), ctx, REF);
  assert.equal(assuntoDeOutraMateria.valido, false);
  assert.ok(assuntoDeOutraMateria.problemas.some((p) => p.mensagem === 'assunto de outra matéria'));

  // m2 está inativa: o histórico legado continua válido; T-09 só impede novo registro.
  const inativa = G.avaliarRegistro(base({ materiaId: 'm2', assuntoId: null }), ctx, REF);
  assert.equal(inativa.valido, true);
  assert.deepEqual(inativa.problemas, []);
});

test('identidade e timestamps são sinalizados sem invalidar a estatística', () => {
  const semId = G.avaliarRegistro(base({ id: undefined }), ctx, REF);
  assert.equal(semId.valido, true);
  assert.ok(semId.problemasIdentidade.some((p) => p.campo === 'id' && p.mensagem === 'identificador ausente'));

  const idInvalido = G.avaliarRegistro(base({ id: 123 }), ctx, REF);
  assert.equal(idInvalido.valido, true);
  assert.ok(idInvalido.problemasIdentidade.some((p) => p.mensagem === 'identificador com tipo inválido'));

  const timestampInvalido = G.avaliarRegistro(base({ createdAt: 'ontem' }), ctx, REF);
  assert.equal(timestampInvalido.valido, true);
  assert.ok(timestampInvalido.problemasIdentidade.some((p) => p.campo === 'createdAt' && p.mensagem === 'timestamp inválido'));

  // Compatibilidade: timestamp vazio não é problema nesta etapa (decisão 7).
  const vazio = G.avaliarRegistro(base({ createdAt: '', updatedAt: '' }), ctx, REF);
  assert.equal(vazio.problemasIdentidade.length, 0);
});

test('classes e resumo separam preservado, válido e elegível por métrica', () => {
  const lista = [
    base({ id: 'ok' }),
    base({ id: 'estudo', totalQuestoes: 0, acertos: 0, tempoEstudo: 30 }),
    base({ id: 'inativa', materiaId: 'm2', assuntoId: null }),
    base({ id: 'futura', data: '2026-12-08' }),
    base({ id: 'negativa', totalQuestoes: -10, acertos: 0 }),
  ];
  const { avaliacoes, problemas, resumo } = G.classificarRegistros(lista, ctx, REF);
  assert.deepEqual(resumo, {
    total: 5,
    validos: 3,
    comProblemas: 2,
    elegiveisQuestoes: 2,
    elegiveisTempo: 3,
    preservadosSemCalculo: 2,
  });
  assert.equal(avaliacoes[1].elegivelQuestoes, false);
  assert.equal(avaliacoes[1].elegivelTempo, true);
  assert.ok(problemas.find((p) => p.id === 'futura').motivos.includes('data futura'));
  assert.ok(problemas.find((p) => p.id === 'negativa').motivos.includes('total de questões negativo'));
});

test('ids repetidos são sinalizados em todas as ocorrências sem invalidar', () => {
  const { avaliacoes } = G.classificarRegistros([base({ id: 'dup' }), base({ id: 'dup' })], ctx, REF);
  assert.equal(avaliacoes.length, 2);
  for (const avaliacao of avaliacoes) {
    assert.equal(avaliacao.valido, true);
    assert.ok(avaliacao.problemasIdentidade.some((p) => p.mensagem === 'identificador repetido'));
    assert.match(avaliacao._key, /:dup$/);
  }
  assert.notEqual(avaliacoes[0]._key, avaliacoes[1]._key);
});

test('normalizarRegistrosLidos devolve registros, problemas e resumo com campos internos', () => {
  const { registros, problemas, resumo } = V.normalizarRegistrosLidos([base({ id: undefined })], ctx, REF);
  assert.equal(registros.length, 1);
  assert.equal('id' in registros[0], false, 'não fabrica id sintético');
  assert.match(registros[0]._key, /:sem-id$/);
  assert.equal(registros[0]._valido, true);
  assert.equal(registros[0]._elegivelQuestoes, true);
  assert.equal(registros[0]._elegivelTempo, true);
  assert.equal(problemas.length, 1);
  assert.ok(problemas[0].motivos.includes('identificador ausente'));
  assert.deepEqual(resumo, {
    total: 1,
    validos: 1,
    comProblemas: 1,
    elegiveisQuestoes: 1,
    elegiveisTempo: 1,
    preservadosSemCalculo: 0,
  });
});

test('formulário e leitura compartilham a mesma classificação', () => {
  const casos = [
    { entrada: base({ data: '2026-12-08' }), valido: false },
    { entrada: base({ acertos: 41 }), valido: false },
    { entrada: base({ materiaId: 'mX' }), valido: false },
    { entrada: base(), valido: true },
    { entrada: base({ materiaId: 'm2', assuntoId: null }), valido: true },
  ];
  for (const caso of casos) {
    const erros = V.validarRegistro(caso.entrada, ctx, REF);
    assert.equal(Object.keys(erros).length === 0, caso.valido, JSON.stringify(caso.entrada));
    assert.equal(G.avaliarRegistro(caso.entrada, ctx, REF).valido, caso.valido, JSON.stringify(caso.entrada));
  }

  const estudoFormulario = base({ semQuestoes: true, totalQuestoes: 0, acertos: 0, tempoEstudo: 30 });
  assert.deepEqual(V.validarRegistro(estudoFormulario, ctx, REF), {});
  assert.equal(G.avaliarRegistro(base({ totalQuestoes: 0, acertos: 0, tempoEstudo: 30 }), ctx, REF).valido, true);
});

test('R1: tempo ausente, vazio, null, espaços e não numérico não vira zero', () => {
  for (const tempo of [undefined, '', null, '   ', 'abc']) {
    const entrada = base({ totalQuestoes: 10, acertos: 5, tempoEstudo: tempo });
    const normalizado = V.normalizarRegistro(entrada);
    assert.equal(normalizado.tempoEstudo, null, JSON.stringify(tempo));

    const leitura = G.avaliarRegistro(normalizado, ctx, REF);
    assert.equal(leitura.valido, false, JSON.stringify(tempo));
    assert.ok(leitura.problemas.some((p) => p.campo === 'tempoEstudo'), JSON.stringify(tempo));

    const erros = V.validarRegistro(entrada, ctx, REF);
    assert.deepEqual(Object.keys(erros), ['tempoEstudo'], JSON.stringify(tempo));
  }
});

test('R1: zero explícito é válido com questões e números válidos são preservados', () => {
  const zero = base({ totalQuestoes: 10, acertos: 5, tempoEstudo: '0' });
  assert.equal(V.normalizarRegistro(zero).tempoEstudo, 0);
  assert.deepEqual(V.validarRegistro(zero, ctx, REF), {});
  assert.equal(G.avaliarRegistro(V.normalizarRegistro(zero), ctx, REF).valido, true);

  const comEspacos = base({ totalQuestoes: 10, acertos: 5, tempoEstudo: ' 5 ' });
  assert.equal(V.normalizarRegistro(comEspacos).tempoEstudo, 5);
  assert.deepEqual(V.validarRegistro(comEspacos, ctx, REF), {});

  for (const tempo of [-1, 2.5, true, Infinity]) {
    const entrada = base({ totalQuestoes: 10, acertos: 5, tempoEstudo: tempo });
    assert.deepEqual(Object.keys(V.validarRegistro(entrada, ctx, REF)), ['tempoEstudo'], JSON.stringify(tempo));
  }
});

test('R1: exceção de estudo sem questões é preservada', () => {
  const estudo = base({ semQuestoes: true, totalQuestoes: 10, acertos: 5, tempoEstudo: 30 });
  const normalizado = V.normalizarRegistro(estudo);
  assert.deepEqual(
    [normalizado.totalQuestoes, normalizado.acertos, normalizado.tempoEstudo],
    [0, 0, 30],
  );
  assert.deepEqual(V.validarRegistro(estudo, ctx, REF), {});
  assert.equal(G.avaliarRegistro(normalizado, ctx, REF).valido, true);

  const estudoZero = base({ semQuestoes: true, totalQuestoes: 0, acertos: 0, tempoEstudo: 0 });
  assert.deepEqual(Object.keys(V.validarRegistro(estudoZero, ctx, REF)), ['tempoEstudo']);
  assert.equal(G.avaliarRegistro(V.normalizarRegistro(estudoZero), ctx, REF).valido, false);

  // Exceção documentada 5.2 × 6.6: a leitura aceita 0/0/30; o formulário sem a flag exige total > 0.
  const semFlag = base({ totalQuestoes: 0, acertos: 0, tempoEstudo: 30 });
  assert.equal(G.avaliarRegistro(V.normalizarRegistro(semFlag), ctx, REF).valido, true);
  assert.deepEqual(Object.keys(V.validarRegistro(semFlag, ctx, REF)), ['totalQuestoes']);
});

test('R1: serviço exige tempo explícito e persiste zero apenas quando informado', () => {
  gravar(KEYS.materias, materias);
  gravar(KEYS.assuntos, assuntos);
  const entrada = { data: D.hojeLocal(), materiaId: 'm1', totalQuestoes: 10, acertos: 5, banca: 'FGV' };

  for (const tempoEstudo of [undefined, '', null, '   ', 'abc', -1, 2.5]) {
    assert.throws(() => R.criarRegistro({ ...entrada, tempoEstudo }), /tempo/i, JSON.stringify(tempoEstudo));
  }
  assert.equal(R.listarRegistros().length, 0);

  const criado = R.criarRegistro({ ...entrada, tempoEstudo: 0 });
  assert.equal(criado.tempoEstudo, 0);
  assert.equal(R.listarRegistros()[0].tempoEstudo, 0);

  const estudo = R.criarRegistro({ ...entrada, semQuestoes: true, totalQuestoes: 0, acertos: 0, tempoEstudo: 30 });
  assert.deepEqual([estudo.totalQuestoes, estudo.acertos, estudo.tempoEstudo], [0, 0, 30]);
  assert.throws(
    () => R.criarRegistro({ ...entrada, semQuestoes: true, totalQuestoes: 0, acertos: 0, tempoEstudo: 0 }),
    /Sem questões|tempo/i,
  );
});

test('R2: chaveIdentidade canonicaliza as bordas e preserva o id original', () => {
  assert.equal(G.chaveIdentidade(' r1 '), 'r1');
  assert.equal(G.idDeRegistro({ id: ' r1 ' }), ' r1 ');
  assert.equal(G.chaveIdentidade('   '), null);

  const { avaliacoes, problemas } = G.classificarRegistros([
    base({ id: 'r1' }),
    base({ id: ' r1 ' }),
    base({ id: 'dup' }),
    base({ id: 'dup' }),
    base({ id: undefined }),
  ], ctx, REF);

  assert.deepEqual(avaliacoes.map((a) => a.id), ['r1', ' r1 ', 'dup', 'dup', null]);
  for (const avaliacao of avaliacoes.slice(0, 4)) {
    assert.ok(avaliacao.problemasIdentidade.some((p) => p.mensagem === 'identificador repetido'));
  }
  assert.equal(new Set(avaliacoes.map((a) => a._key)).size, 5);
  assert.equal(problemas.filter((p) => p.motivos.includes('identificador repetido')).length, 4);

  const { registros } = V.normalizarRegistrosLidos([base({ id: ' r1 ' })], ctx, REF);
  assert.equal(registros[0].id, ' r1 ', 'a leitura preserva o id original');
});

test('E1: edição de legado não inventa zero e preserva valor explícito', () => {
  const ler = (bruto) => V.normalizarRegistrosLidos([bruto], ctx, REF).registros[0];

  const semTempo = V.registroParaFormulario(ler(base({ tempoEstudo: undefined })));
  assert.equal(semTempo.tempoEstudo, '');
  assert.equal(semTempo.totalQuestoes, '40');
  assert.equal(semTempo.acertos, '32');
  assert.equal(semTempo.semQuestoes, false);
  assert.ok(V.validarRegistro(semTempo, ctx, REF).tempoEstudo);
  assert.deepEqual(V.validarRegistro({ ...semTempo, tempoEstudo: '0' }, ctx, REF), {});

  const invalido = V.registroParaFormulario(ler(base({ tempoEstudo: 'abc' })));
  assert.equal(invalido.tempoEstudo, '');

  const zero = V.registroParaFormulario(ler(base({ totalQuestoes: 10, acertos: 5, tempoEstudo: 0 })));
  assert.equal(zero.tempoEstudo, '0');

  const estudo = V.registroParaFormulario(ler(base({ totalQuestoes: 0, acertos: 0, tempoEstudo: 30 })));
  assert.equal(estudo.semQuestoes, true);
  assert.equal(estudo.totalQuestoes, '');
  assert.equal(estudo.tempoEstudo, '30');

  const semTotal = V.registroParaFormulario(ler({ id: 'x', data: '2026-12-01', materiaId: 'm1', tempoEstudo: 30 }));
  assert.equal(semTotal.semQuestoes, false, 'total ausente não vira "sem questões"');
  assert.equal(semTotal.totalQuestoes, '');
});

test('campos internos não são persistidos e o id ausente continua ausente', () => {
  gravar(KEYS.materias, materias);
  gravar(KEYS.assuntos, assuntos);

  const criado = R.criarRegistro({ data: D.hojeLocal(), materiaId: 'm1', totalQuestoes: 10, acertos: 5, tempoEstudo: 0, banca: 'FGV' });
  const envelope = JSON.parse(mem.get(KEYS.registros));
  const bruto = envelope.data[0];
  assert.equal(bruto.id, criado.id);
  for (const campo of ['_key', '_valido', '_elegivelQuestoes', '_elegivelTempo', '_bruto']) {
    assert.equal(Object.prototype.hasOwnProperty.call(bruto, campo), false, `${campo} não deve ser persistido`);
  }

  const lido = R.lerRegistros({ materias, assuntos }).registros[0];
  assert.match(lido._key, /:/);
  assert.equal(lido._valido, true);

  assert.throws(() => R.excluirRegistro(undefined), /sem identificador/);
  assert.equal(R.listarRegistros().length, 1);
});
