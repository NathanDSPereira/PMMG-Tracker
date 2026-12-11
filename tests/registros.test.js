// Leitura tolerante de registros (T-02 / F12 e F21).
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
const V = await import('../src/utils/validators.js');
const C = await import('../src/utils/calculations.js');
const R = await import('../src/services/registroService.js');

const gravar = (chave, dados) => mem.set(chave, JSON.stringify({ version: SCHEMA_VERSION, data: dados }));

const materias = [{ id: 'm1', nome: 'Português' }, { id: 'm2', nome: 'Matemática' }];
const assuntos = [{ id: 'a1', materiaId: 'm1', nome: 'Crase' }];
const ctx = { materias, assuntos };

const valido = (extra = {}) => ({
  id: 'r1', data: '2026-12-01', materiaId: 'm1', assuntoId: 'a1', banca: 'FGV',
  totalQuestoes: 40, acertos: 32, tempoEstudo: 60, observacoes: 'ok',
  createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', ...extra,
});

const semInternos = (registro) =>
  Object.fromEntries(Object.entries(registro).filter(([campo]) => !campo.startsWith('_')));

beforeEach(() => {
  mem.clear();
});

test('registro válido é preservado sem alterações nem problemas', () => {
  const { registros, problemas } = V.normalizarRegistrosLidos([valido()], ctx);
  assert.deepEqual(semInternos(registros[0]), valido());
  assert.deepEqual(problemas, []);
});

test('campos ausentes recebem valor neutro, são sinalizados e não geram NaN', () => {
  const { registros, problemas } = V.normalizarRegistrosLidos([{ id: 'r2', data: '2026-12-01', materiaId: 'm1' }], ctx);
  const r = registros[0];
  assert.equal(r.banca, '');
  assert.equal(r.observacoes, '');
  assert.equal(r.assuntoId, null);
  assert.deepEqual([r.totalQuestoes, r.acertos, r.tempoEstudo], [0, 0, 0]);
  assert.deepEqual([r.createdAt, r.updatedAt], ['', '']);

  const motivos = problemas[0].motivos;
  assert.ok(motivos.includes('total de questões ausente ou inválido'));
  assert.ok(motivos.includes('acertos ausente ou inválido'));
  assert.ok(motivos.includes('tempo de estudo ausente ou inválido'));
  assert.ok(motivos.includes('sem questões e sem tempo de estudo'));

  const resumo = C.resumir(registros);
  assert.ok([resumo.questoes, resumo.acertos, resumo.erros, resumo.tempo].every(Number.isFinite));
  assert.equal(resumo.aproveitamento, null);
});

test('números em texto são convertidos e o cálculo continua correto', () => {
  const { registros, problemas } = V.normalizarRegistrosLidos(
    [valido({ totalQuestoes: '40', acertos: '32', tempoEstudo: '60' })], ctx,
  );
  assert.deepEqual([registros[0].totalQuestoes, registros[0].acertos, registros[0].tempoEstudo], [40, 32, 60]);
  assert.deepEqual(problemas, []);
  assert.equal(C.resumir(registros).aproveitamento, 80);
  assert.equal(C.resumir([{ totalQuestoes: '10', acertos: '5', tempoEstudo: 0 }]).aproveitamento, 50);
});

test('resumir e porBanca toleram estruturas incompletas ou inesperadas (F21)', () => {
  assert.doesNotThrow(() => C.porBanca([{ totalQuestoes: 10, acertos: 5, tempoEstudo: 0 }]));
  const bancas = C.porBanca([{ banca: 'FGV' }, { banca: ' fgv ' }, {}]);
  assert.equal(bancas.find((b) => b.id === 'FGV').sessoes, 2);
  assert.equal(bancas.find((b) => b.nome === 'Não informada').sessoes, 1);

  assert.equal(C.resumir(undefined).sessoes, 0);
  const vazio = C.resumir([null, {}]);
  assert.equal(vazio.sessoes, 2);
  assert.ok([vazio.questoes, vazio.acertos, vazio.erros, vazio.tempo].every(Number.isFinite));
  assert.equal(vazio.aproveitamento, null);
});

test('valores fora das regras são preservados e sinalizados, sem descarte', () => {
  const bruto = {
    id: 'r3', data: '2026-02-30', materiaId: 'm1', assuntoId: null, banca: 'X',
    totalQuestoes: -1, acertos: 5, tempoEstudo: -2, observacoes: null,
  };
  const { registros, problemas } = V.normalizarRegistrosLidos([bruto], ctx);
  assert.equal(registros.length, 1);
  assert.equal(registros[0].data, '2026-02-30');
  assert.equal(registros[0].totalQuestoes, -1);

  const motivos = problemas[0].motivos;
  assert.ok(motivos.includes('data inválida'));
  assert.ok(motivos.includes('total de questões negativo'));
  assert.ok(motivos.includes('tempo de estudo negativo'));
  assert.ok(motivos.includes('acertos maiores que o total'));
  assert.equal(C.resumir(registros).sessoes, 1);
});

test('referências ausentes ou inconsistentes são sinalizadas sem remover o registro', () => {
  const { registros, problemas } = V.normalizarRegistrosLidos([
    valido({ id: 'r4', materiaId: 'mX' }),
    valido({ id: 'r5', materiaId: 'm2', assuntoId: 'a1' }),
    valido({ id: 'r6', assuntoId: 'aX' }),
  ], ctx);
  assert.equal(registros.length, 3);
  assert.ok(problemas.find((p) => p.id === 'r4').motivos.includes('matéria não encontrada'));
  assert.ok(problemas.find((p) => p.id === 'r5').motivos.includes('assunto de outra matéria'));
  assert.ok(problemas.find((p) => p.id === 'r6').motivos.includes('assunto não encontrado'));
});

test('registro sem id permanece sem id e ids repetidos são sinalizados (CT-01)', () => {
  const { registros, problemas } = V.normalizarRegistrosLidos([
    valido({ id: undefined }),
    valido(),
    valido(),
  ], ctx);
  assert.equal(registros.length, 3);
  assert.equal('id' in registros[0], false, 'não deve fabricar __sem_id_N');
  assert.equal(registros[0]._key.includes(':sem-id'), true);
  assert.ok(problemas.find((p) => p.indice === 0).motivos.includes('identificador ausente'));
  assert.ok(problemas.find((p) => p.indice === 2).motivos.includes('identificador repetido'));
});

test('entradas que não são objetos viram registros neutros sinalizados', () => {
  const { registros, problemas } = V.normalizarRegistrosLidos([null, 'x', 42], ctx);
  assert.equal(registros.length, 3);
  assert.equal(problemas.length, 3);
  assert.ok(problemas.every((p) => p.motivos.includes('registro não é um objeto')));
});

test('lerRegistros sanitiza a leitura do storage e listarRegistros não descarta nada', () => {
  gravar('pmmg_tracker_materias', materias);
  gravar('pmmg_tracker_assuntos', assuntos);
  gravar('pmmg_tracker_registros', [
    valido({ id: 'ok' }),
    { id: 'ruim', data: '2026-12-01', materiaId: 'm1' },
  ]);

  const { registros, problemas } = R.lerRegistros();
  assert.equal(registros.length, 2);
  assert.equal(problemas.length, 1);
  assert.equal(problemas[0].id, 'ruim');
  assert.equal(R.listarRegistros().length, 2);

  // Uma gravação normal não pode apagar o registro incompleto.
  R.criarRegistro({ data: '2026-12-02', materiaId: 'm1', totalQuestoes: 10, acertos: 5, tempoEstudo: 0, banca: 'FGV' });
  const depois = R.listarRegistros();
  assert.equal(depois.length, 3);
  assert.ok(depois.some((r) => r.id === 'ruim'));
});

test('R2: operações por id ausente ou ambíguo são bloqueadas sem alterar o storage', () => {
  gravar('pmmg_tracker_materias', materias);
  gravar('pmmg_tracker_assuntos', assuntos);
  gravar('pmmg_tracker_registros', [
    valido({ id: 'dup', acertos: 10 }),
    valido({ id: 'dup', acertos: 20 }),
    valido({ id: 'unico' }),
    valido({ id: undefined }),
  ]);
  const brutoAntes = mem.get('pmmg_tracker_registros');

  assert.throws(() => R.atualizarRegistro('dup', valido({ id: 'dup', acertos: 30 })), /Há 2 registros/);
  assert.throws(() => R.excluirRegistro('dup'), /Há 2 registros/);
  assert.throws(() => R.atualizarRegistro(undefined, valido()), /sem identificador/);
  assert.throws(() => R.excluirRegistro(undefined), /sem identificador/);
  assert.throws(() => R.atualizarRegistro('   ', valido()), /sem identificador/);
  assert.throws(() => R.excluirRegistro('   '), /sem identificador/);
  assert.throws(() => R.excluirRegistro('nao-existe'), /não encontrado/);

  assert.equal(mem.get('pmmg_tracker_registros'), brutoAntes, 'nenhuma operação bloqueada pode gravar');
});

test('R2: ids com espaços são comparados pela chave canônica e preservados', () => {
  gravar('pmmg_tracker_materias', materias);
  gravar('pmmg_tracker_assuntos', assuntos);
  gravar('pmmg_tracker_registros', [valido({ id: 'r1' }), valido({ id: ' r1 ' })]);
  const brutoAntes = mem.get('pmmg_tracker_registros');

  assert.throws(() => R.atualizarRegistro('r1', valido({ id: 'r1', acertos: 10 })), /Há 2 registros/);
  assert.throws(() => R.excluirRegistro(' r1 '), /Há 2 registros/);
  assert.equal(mem.get('pmmg_tracker_registros'), brutoAntes);

  gravar('pmmg_tracker_registros', [valido({ id: ' r1 ' })]);
  R.atualizarRegistro('r1', valido({ id: 'r1', acertos: 10 }));
  const depois = JSON.parse(mem.get('pmmg_tracker_registros')).data;
  assert.equal(depois[0].id, ' r1 ', 'id original preservado na edição');
  assert.equal(depois[0].acertos, 10);

  R.excluirRegistro('r1');
  assert.equal(JSON.parse(mem.get('pmmg_tracker_registros')).data.length, 0);
});

test('série temporal ignora datas inválidas sem apagar os demais pontos', () => {
  const serie = C.serieTemporal([
    { data: '2026-12-01', totalQuestoes: 10, acertos: 5, tempoEstudo: 0 },
    { data: '', totalQuestoes: 10, acertos: 5, tempoEstudo: 0 },
  ], { de: '2026-12-01', ate: '2026-12-02' }, 'dia');
  assert.equal(serie.pontos.length, 2);
  assert.equal(serie.pontos[0].aproveitamento, 50);
  assert.equal(serie.pontos[1].aproveitamento, null);
});

test('E1: criarRegistro preserva irmãos brutos, inclusive legado sem tempoEstudo', () => {
  gravar(KEYS.materias, materias);
  gravar(KEYS.assuntos, assuntos);
  const legado = {
    id: 'legado', data: '2026-12-01', materiaId: 'm1', totalQuestoes: 10, acertos: 5,
    campoDesconhecido: { x: 1 },
  };
  const irmao = valido({ id: 'irmao', totalQuestoes: 20, acertos: 10 });
  gravar(KEYS.registros, [legado, irmao]);

  R.criarRegistro({ data: '2026-12-02', materiaId: 'm1', totalQuestoes: 10, acertos: 5, tempoEstudo: 0, banca: 'FGV' });

  const depois = JSON.parse(mem.get(KEYS.registros)).data;
  assert.equal(depois.length, 3);
  assert.deepEqual(depois[0], legado, 'legado deve permanecer objeto-idêntico no storage');
  assert.equal('tempoEstudo' in depois[0], false, 'ausência de tempoEstudo não pode virar 0');
  assert.deepEqual(depois[1], irmao);
  assert.equal(depois[2].tempoEstudo, 0);
});

test('E1: atualizarRegistro altera apenas o alvo e preserva o irmão bruto', () => {
  gravar(KEYS.materias, materias);
  gravar(KEYS.assuntos, assuntos);
  const legado = {
    id: 'legado', data: '2026-12-01', materiaId: 'm1', totalQuestoes: 10, acertos: 5,
    extra: 'manter', tempoEstudo: 'invalido',
  };
  const alvo = valido({ id: 'alvo', totalQuestoes: 20, acertos: 10 });
  gravar(KEYS.registros, [legado, alvo]);

  R.atualizarRegistro('alvo', {
    data: '2026-12-01', materiaId: 'm1', totalQuestoes: 20, acertos: 15, tempoEstudo: 45, banca: 'FGV',
  });

  const depois = JSON.parse(mem.get(KEYS.registros)).data;
  assert.deepEqual(depois[0], legado, 'irmão não selecionado deve ficar intacto');
  assert.equal(depois[1].id, 'alvo');
  assert.equal(depois[1].acertos, 15);
  assert.equal(depois[1].tempoEstudo, 45);
  assert.equal(depois[1].createdAt, alvo.createdAt, 'createdAt do alvo é preservado');
});

test('E1: excluirRegistro remove só a ocorrência e mantém ordem dos irmãos', () => {
  gravar(KEYS.materias, materias);
  gravar(KEYS.assuntos, assuntos);
  const a = { id: 'a', data: '2026-12-01', materiaId: 'm1', totalQuestoes: 10, acertos: 5, semTempo: true };
  const b = valido({ id: 'b' });
  const c = { id: 'c', data: '2026-12-01', materiaId: 'm1', totalQuestoes: 30, acertos: 20 };
  gravar(KEYS.registros, [a, b, c]);

  R.excluirRegistro('b');

  const depois = JSON.parse(mem.get(KEYS.registros)).data;
  assert.deepEqual(depois, [a, c]);
});

test('E1: atualização inválida não grava no storage', () => {
  gravar(KEYS.materias, materias);
  gravar(KEYS.assuntos, assuntos);
  gravar(KEYS.registros, [valido({ id: 'ok' })]);
  const antes = mem.get(KEYS.registros);

  assert.throws(
    () => R.atualizarRegistro('ok', { data: '2026-12-01', materiaId: 'm1', totalQuestoes: 10, acertos: 5 }),
    /tempo/i,
  );
  assert.equal(mem.get(KEYS.registros), antes, 'entrada inválida não pode escrever');
});

test('E1: irmãos nulos e primitivos são preservados no CRUD', () => {
  gravar(KEYS.materias, materias);
  gravar(KEYS.assuntos, assuntos);
  const alvo = valido({ id: 'ok' });
  gravar(KEYS.registros, [null, 'texto', 42, alvo]);

  R.criarRegistro({ data: '2026-12-02', materiaId: 'm1', totalQuestoes: 10, acertos: 5, tempoEstudo: 0 });
  let depois = JSON.parse(mem.get(KEYS.registros)).data;
  assert.deepEqual(depois.slice(0, 3), [null, 'texto', 42]);
  assert.equal(depois.length, 5);

  R.atualizarRegistro('ok', { data: '2026-12-01', materiaId: 'm1', totalQuestoes: 10, acertos: 5, tempoEstudo: 30 });
  depois = JSON.parse(mem.get(KEYS.registros)).data;
  assert.deepEqual(depois.slice(0, 3), [null, 'texto', 42]);
  assert.equal(depois.length, 5);

  R.excluirRegistro('ok');
  depois = JSON.parse(mem.get(KEYS.registros)).data;
  assert.deepEqual(depois.slice(0, 3), [null, 'texto', 42]);
  assert.equal(depois.length, 4);
});

test('E1: editar legado sem tempo exige valor explícito e grava só no alvo', () => {
  gravar(KEYS.materias, materias);
  gravar(KEYS.assuntos, assuntos);
  const legado = { id: 'legado', data: '2026-12-01', materiaId: 'm1', totalQuestoes: 10, acertos: 5 };
  const irmao = valido({ id: 'irmao' });
  gravar(KEYS.registros, [legado, irmao]);
  const antes = mem.get(KEYS.registros);

  const alvo = R.lerRegistros().registros.find((r) => r.id === 'legado');
  const form = V.registroParaFormulario(alvo);
  assert.equal(form.tempoEstudo, '', 'tempo ausente deve abrir vazio, não 0');

  assert.throws(() => R.atualizarRegistro('legado', form), /tempo/i);
  assert.equal(mem.get(KEYS.registros), antes, 'sem valor explícito não pode gravar');

  R.atualizarRegistro('legado', { ...form, tempoEstudo: 0 });
  const depois = JSON.parse(mem.get(KEYS.registros)).data;
  assert.equal(depois[0].tempoEstudo, 0);
  assert.equal(depois[0].id, 'legado');
  assert.deepEqual(depois[1], irmao, 'irmão permanece intacto');
});
