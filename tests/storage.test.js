// Sincronização entre abas (T-01 / F11, F14, F44).
import assert from 'node:assert/strict';
import { test } from 'node:test';

const mem = new Map();
let escritas = 0;

globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => {
    escritas += 1;
    mem.set(k, String(v));
  },
  removeItem: (k) => {
    escritas += 1;
    mem.delete(k);
  },
  get length() { return mem.size; },
};

const { KEYS } = await import('../src/data/config.js');
const S = await import('../src/services/storageService.js');

// Aquece a verificação: a escrita de teste só pode acontecer na primeira chamada.
S.disponivel();
mem.clear();
escritas = 0;

function janelaFalsa() {
  const ouvintes = new Set();
  return {
    addEventListener: (tipo, fn) => { if (tipo === 'storage') ouvintes.add(fn); },
    removeEventListener: (tipo, fn) => { if (tipo === 'storage') ouvintes.delete(fn); },
    emitir: (key) => { for (const fn of [...ouvintes]) fn({ key }); },
    ouvintes,
  };
}

function comJanela(fn) {
  const anterior = globalThis.window;
  const win = janelaFalsa();
  globalThis.window = win;
  try {
    return fn(win);
  } finally {
    globalThis.window = anterior;
  }
}

test('disponibilidade é verificada uma única vez e recarregar não escreve no storage (F11)', () => {
  escritas = 0;
  assert.equal(S.disponivel(), true);
  assert.equal(S.disponivel(), true);
  assert.equal(escritas, 0, 'chamadas seguintes não devem gravar a chave de teste');
});

test('observer reage só às chaves de KEYS e ao clear (F11, F44)', () => {
  comJanela((win) => {
    let chamadas = 0;
    const parar = S.observar(() => { chamadas += 1; });

    win.emitir('pmmg_tracker_teste');
    win.emitir(`${KEYS.registros}_corrompido`);
    win.emitir('outro_app_chave');
    assert.equal(chamadas, 0, 'chave de teste, cópia e chaves alheias não sincronizam');

    for (const chave of Object.values(KEYS)) win.emitir(chave);
    assert.equal(chamadas, Object.values(KEYS).length);

    win.emitir(null);
    assert.equal(chamadas, Object.values(KEYS).length + 1, 'clear em outra aba deve recarregar');

    parar();
    win.emitir(KEYS.registros);
    assert.equal(chamadas, Object.values(KEYS).length + 1, 'cancelar deve remover o ouvinte');
  });
});

test('cópia _corrompido só é regravada quando o conteúdo muda (F14)', () => {
  mem.clear();
  escritas = 0;

  mem.set(KEYS.registros, '{quebrado');
  S.ler(KEYS.registros, []);
  S.ler(KEYS.registros, []);
  assert.equal(mem.get(`${KEYS.registros}_corrompido`), '{quebrado');
  assert.equal(escritas, 1, 'a segunda leitura não deve escrever de novo');

  mem.set(KEYS.registros, '{quebrado2');
  S.ler(KEYS.registros, []);
  assert.equal(mem.get(`${KEYS.registros}_corrompido`), '{quebrado2');
  assert.equal(escritas, 2);
});

test('uma sincronização entre abas não emite novas escritas (F11)', () => {
  mem.clear();
  escritas = 0;

  comJanela((win) => {
    let recargas = 0;
    const parar = S.observar(() => {
      recargas += 1;
      // Equivalente ao carregar(): relê todas as chaves e revalida o armazenamento.
      S.ler(KEYS.registros, []);
      S.ler(KEYS.materias, []);
      S.ler(KEYS.assuntos, []);
      S.ler(KEYS.settings, {});
      S.disponivel();
    });

    win.emitir(KEYS.registros);
    assert.equal(recargas, 1);
    assert.equal(escritas, 0, 'recarregar não pode gerar eventos para a outra aba');

    win.emitir(KEYS.settings);
    assert.equal(recargas, 2);
    assert.equal(escritas, 0);

    parar();
  });
});
