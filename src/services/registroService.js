import { KEYS } from '../data/config.js';
import { novoId } from '../utils/ids.js';
import { chaveIdentidade } from '../utils/registroRegras.js';
import { normalizarRegistro, normalizarRegistrosLidos, validarRegistro } from '../utils/validators.js';
import { gravar, ler } from './storageService.js';

const contexto = () => ({ materias: ler(KEYS.materias, []), assuntos: ler(KEYS.assuntos, []) });

// Lê e sanitiza os registros, devolvendo também os problemas encontrados (T-02).
// Esta visão é apenas para exibição/cálculos; nunca é fonte de gravação.
export function lerRegistros(ctx) {
  return normalizarRegistrosLidos(ler(KEYS.registros, []), ctx ?? contexto());
}

// Lista bruta do storage, sem sanitização: fonte exclusiva de gravação do CRUD.
// Assim os registros não selecionados permanecem intactos (E1).
function lerBrutos() {
  const lista = ler(KEYS.registros, []);
  return Array.isArray(lista) ? lista : [];
}

// Campos internos de runtime (ex.: _key, _bruto) nunca são persistidos.
const CAMPOS_INTERNOS = new Set(['_key', '_valido', '_elegivelQuestoes', '_elegivelTempo', '_bruto']);
const semCamposInternos = (registro) =>
  registro && typeof registro === 'object'
    ? Object.fromEntries(Object.entries(registro).filter(([campo]) => !CAMPOS_INTERNOS.has(campo)))
    : registro;

// Visão sanitizada para interface/exportação: nunca descarta registros.
export const listarRegistros = () => lerRegistros().registros.map(semCamposInternos);

function exigirId(id, acao) {
  if (!chaveIdentidade(id)) throw new Error(`Registro sem identificador não pode ser ${acao}.`);
}

// Compara identidades pela chave canônica, sem alterar o id original.
// Tolera itens brutos nulos/primitivos preservados no array.
function ocorrenciasPorIdentidade(lista, id) {
  const chave = chaveIdentidade(id);
  return chave ? lista.filter((r) => chaveIdentidade(r?.id) === chave) : [];
}

function exigirOperacaoUnica(ocorrencias, acao) {
  if (ocorrencias.length > 1) {
    throw new Error(`Há ${ocorrencias.length} registros com este identificador; a ${acao} foi bloqueada para não afetar outras ocorrências.`);
  }
}

function preparar(entrada) {
  const erros = validarRegistro(entrada, { materias: ler(KEYS.materias, []), assuntos: ler(KEYS.assuntos, []) });
  if (Object.keys(erros).length) throw new Error(Object.values(erros)[0]);
  return normalizarRegistro(entrada);
}

export function criarRegistro(entrada) {
  const agora = new Date().toISOString();
  const registro = { id: novoId(), ...preparar(entrada), createdAt: agora, updatedAt: agora };
  // Acrescenta ao array bruto: nenhum registro existente é reescrito.
  gravar(KEYS.registros, [...lerBrutos(), registro]);
  return registro;
}

export function atualizarRegistro(id, entrada) {
  exigirId(id, 'editado');
  const brutos = lerBrutos();
  const ocorrencias = ocorrenciasPorIdentidade(brutos, id);
  exigirOperacaoUnica(ocorrencias, 'edição');
  const atual = ocorrencias[0];
  if (!atual) throw new Error('Registro não encontrado.');
  const indice = brutos.indexOf(atual);
  // Só a ocorrência selecionada muda; campos internos dessa ocorrência não são gravados.
  const novo = { ...semCamposInternos(atual), ...preparar(entrada), updatedAt: new Date().toISOString() };
  const lista = [...brutos];
  lista[indice] = novo;
  gravar(KEYS.registros, lista);
  return novo;
}

export function excluirRegistro(id) {
  exigirId(id, 'excluído');
  const brutos = lerBrutos();
  const ocorrencias = ocorrenciasPorIdentidade(brutos, id);
  exigirOperacaoUnica(ocorrencias, 'exclusão');
  const atual = ocorrencias[0];
  if (!atual) throw new Error('Registro não encontrado.');
  const indice = brutos.indexOf(atual);
  // Remove apenas a ocorrência selecionada, preservando ordem e demais itens brutos.
  gravar(KEYS.registros, brutos.filter((_, i) => i !== indice));
}
