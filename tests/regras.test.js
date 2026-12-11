import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

const mem = new Map();
let limite = false;
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => {
    if (limite && k === 'pmmg_tracker_registros') throw new Error('QuotaExceeded');
    mem.set(k, String(v));
  },
  removeItem: (k) => mem.delete(k),
  get length() { return mem.size; },
};

const C = await import('../src/utils/calculations.js');
const { validarRegistro } = await import('../src/utils/validators.js');
const M = await import('../src/services/materiaService.js');
const R = await import('../src/services/registroService.js');
const B = await import('../src/services/backupService.js');

beforeEach(() => {
  mem.clear();
  limite = false;
  M.inicializar();
});

const base = (extra = {}) => ({
  data: '2026-12-01', materiaId: M.listarMaterias()[0].id, totalQuestoes: 40, acertos: 32, tempoEstudo: 60, banca: 'FGV', ...extra,
});

test('exemplo do documento: 40 questões, 32 acertos = 8 erros e 80%', () => {
  assert.equal(C.calcularErros(40, 32), 8);
  assert.equal(C.calcularAproveitamento(40, 32), 80);
  assert.equal(C.calcularPercentualErros(40, 32), 20);
});

test('aproveitamento geral é 20/50 = 40%, não a média dos percentuais (6.4)', () => {
  const r = C.resumir([{ totalQuestoes: 10, acertos: 10, tempoEstudo: 0 }, { totalQuestoes: 40, acertos: 10, tempoEstudo: 0 }]);
  assert.equal(r.aproveitamento, 40);
  assert.equal(r.erros, 30);
});

test('registro sem questões soma tempo e não calcula aproveitamento (6.6)', () => {
  R.criarRegistro(base({ semQuestoes: true, tempoEstudo: 30 }));
  const r = C.resumir(R.listarRegistros());
  assert.deepEqual([r.questoes, r.tempo, r.aproveitamento], [0, 30, null]);
});

test('validações da seção 5.2', () => {
  const ctx = { materias: M.listarMaterias(), assuntos: M.listarAssuntos() };
  const campos = (e) => Object.keys(validarRegistro(base(e), ctx, '2026-12-07'));
  assert.deepEqual(campos({}), []);
  assert.deepEqual(campos({ banca: '' }), []);
  assert.deepEqual(campos({ totalQuestoes: 0, acertos: 0 }), ['totalQuestoes']);
  assert.deepEqual(campos({ acertos: -1 }), ['acertos']);
  assert.deepEqual(campos({ acertos: 41 }), ['acertos']);
  assert.deepEqual(campos({ acertos: '' }), ['acertos']);
  assert.deepEqual(campos({ totalQuestoes: 2.5, acertos: 1 }), ['totalQuestoes']);
  assert.deepEqual(campos({ data: '2026-02-30' }), ['data']);
  assert.deepEqual(campos({ data: '2026-12-08' }), ['data']);
  assert.deepEqual(campos({ materiaId: 'x' }), ['materiaId']);
  assert.deepEqual(campos({ tempoEstudo: -5 }), ['tempoEstudo']);
  assert.deepEqual(campos({ tempoEstudo: '' }), ['tempoEstudo']);
  assert.deepEqual(campos({ tempoEstudo: undefined }), ['tempoEstudo']);
  assert.deepEqual(campos({ tempoEstudo: '   ' }), ['tempoEstudo']);
  assert.deepEqual(campos({ tempoEstudo: 'abc' }), ['tempoEstudo']);
  assert.deepEqual(campos({ tempoEstudo: '0' }), []);
  assert.deepEqual(campos({ semQuestoes: true, totalQuestoes: 0, acertos: 0, tempoEstudo: 0 }), ['tempoEstudo']);
  assert.throws(() => R.criarRegistro(base({ acertos: 99 })));
  assert.equal(R.listarRegistros().length, 0);
});

test('criar, editar e excluir registros', () => {
  const r = R.criarRegistro(base());
  R.atualizarRegistro(r.id, base({ acertos: 20 }));
  assert.equal(R.listarRegistros()[0].acertos, 20);
  R.excluirRegistro(r.id);
  assert.equal(R.listarRegistros().length, 0);
});

test('matéria com registros não pode ser excluída; nomes não se repetem', () => {
  const r = R.criarRegistro(base());
  assert.throws(() => M.excluirMateria(r.materiaId), /Desative/);
  assert.throws(() => M.salvarMateria({ nome: ' lingua portuguesa ' }), /Já existe/);
});

test('períodos: 7 dias, janela anterior e série contínua', () => {
  const i = C.intervaloDoPeriodo({ tipo: '7d' }, '2026-12-07');
  assert.deepEqual(i, { de: '2026-12-01', ate: '2026-12-07' });
  assert.deepEqual(C.intervaloAnterior(i), { de: '2026-11-24', ate: '2026-11-30' });
  const s = C.serieTemporal([{ data: '2026-12-02', totalQuestoes: 10, acertos: 5, tempoEstudo: 0 }], i);
  assert.equal(s.pontos.length, 7);
  assert.equal(s.pontos[1].aproveitamento, 50);
  assert.equal(s.pontos[0].aproveitamento, null);
});

test('backup exporta e recupera os dados; arquivo inválido é recusado', () => {
  R.criarRegistro(base());
  const json = JSON.stringify(B.gerarBackup());
  mem.clear();
  B.aplicarBackup(B.lerBackup(json));
  assert.equal(R.listarRegistros().length, 1);
  assert.equal(M.listarMaterias().length, 7);
  assert.throws(() => B.lerBackup('{'), /JSON/);
  assert.throws(() => B.lerBackup('{"a":1}'), /não é um backup/);
  const ruim = JSON.parse(json);
  ruim.dados.registros[0].acertos = 999;
  assert.throws(() => B.lerBackup(JSON.stringify(ruim)), /inconsistente/);
});

test('falha de gravação desfaz a importação inteira', () => {
  const backup = B.lerBackup(JSON.stringify(B.gerarBackup()));
  backup.materias = [];
  limite = true;
  assert.throws(() => B.aplicarBackup(backup), /Não foi possível salvar/);
  assert.equal(M.listarMaterias().length, 7);
});

test('dado corrompido é preservado em uma cópia', () => {
  mem.set('pmmg_tracker_registros', '{quebrado');
  assert.deepEqual(R.listarRegistros(), []);
  assert.equal(mem.get('pmmg_tracker_registros_corrompido'), '{quebrado');
});
