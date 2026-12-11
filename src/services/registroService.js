import { KEYS } from '../data/config.js';
import { novoId } from '../utils/ids.js';
import { normalizarRegistro, normalizarRegistrosLidos, validarRegistro } from '../utils/validators.js';
import { gravar, ler } from './storageService.js';

const contexto = () => ({ materias: ler(KEYS.materias, []), assuntos: ler(KEYS.assuntos, []) });

// Lê e sanitiza os registros, devolvendo também os problemas encontrados (T-02).
export function lerRegistros(ctx) {
  return normalizarRegistrosLidos(ler(KEYS.registros, []), ctx ?? contexto());
}

// Campos internos de runtime (ex.: _key) nunca são persistidos.
const CAMPOS_INTERNOS = new Set(['_key', '_valido', '_elegivelQuestoes', '_elegivelTempo']);
const semCamposInternos = (registro) =>
  registro && typeof registro === 'object'
    ? Object.fromEntries(Object.entries(registro).filter(([campo]) => !CAMPOS_INTERNOS.has(campo)))
    : registro;

// Nunca descarta registros: devolve todos, com tipos normalizados e sem campos internos.
export const listarRegistros = () => lerRegistros().registros.map(semCamposInternos);

function exigirId(id, acao) {
  if (!id) throw new Error(`Registro sem identificador não pode ser ${acao}.`);
}

function preparar(entrada) {
  const erros = validarRegistro(entrada, { materias: ler(KEYS.materias, []), assuntos: ler(KEYS.assuntos, []) });
  if (Object.keys(erros).length) throw new Error(Object.values(erros)[0]);
  return normalizarRegistro(entrada);
}

export function criarRegistro(entrada) {
  const agora = new Date().toISOString();
  const registro = { id: novoId(), ...preparar(entrada), createdAt: agora, updatedAt: agora };
  gravar(KEYS.registros, [...listarRegistros(), registro]);
  return registro;
}

export function atualizarRegistro(id, entrada) {
  exigirId(id, 'editado');
  const lista = listarRegistros();
  const atual = lista.find((r) => r.id === id);
  if (!atual) throw new Error('Registro não encontrado.');
  const novo = { ...atual, ...preparar(entrada), updatedAt: new Date().toISOString() };
  gravar(KEYS.registros, lista.map((r) => (r.id === id ? novo : r)));
  return novo;
}

export function excluirRegistro(id) {
  exigirId(id, 'excluído');
  gravar(KEYS.registros, listarRegistros().filter((r) => r.id !== id));
}
