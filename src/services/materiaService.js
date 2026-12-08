// Matérias e assuntos (relacionados entre si, seção 7.4).
import { KEYS } from '../data/config.js';
import { MATERIAS_INICIAIS } from '../data/seed.js';
import { novoId } from '../utils/ids.js';
import { validarNome } from '../utils/validators.js';
import { existe, gravar, gravarVarios, ler } from './storageService.js';

export const listarMaterias = () => ler(KEYS.materias, []);
export const listarAssuntos = () => ler(KEYS.assuntos, []);

export function dadosIniciais() {
  const createdAt = new Date().toISOString();
  const materias = [];
  const assuntos = [];
  for (const m of MATERIAS_INICIAIS) {
    const id = novoId();
    materias.push({ id, nome: m.nome, descricao: '', ativa: true, createdAt });
    for (const nome of m.assuntos) assuntos.push({ id: novoId(), materiaId: id, nome, descricao: '', ativa: true, createdAt });
  }
  return { materias, assuntos };
}

// Só semeia no primeiro acesso: quem apagou todas as matérias não as recebe de volta.
export function inicializar() {
  if (existe(KEYS.materias)) return;
  const { materias, assuntos } = dadosIniciais();
  gravarVarios([[KEYS.materias, materias], [KEYS.assuntos, assuntos]]);
}

function salvar(chave, lista, id, dados, irmaos) {
  const erro = validarNome(dados.nome, irmaos, id);
  if (erro) throw new Error(erro);
  const limpo = { ...dados, nome: dados.nome.trim(), descricao: String(dados.descricao ?? '').trim() };
  if (id) {
    if (!lista.some((x) => x.id === id)) throw new Error('Item não encontrado.');
    gravar(chave, lista.map((x) => (x.id === id ? { ...x, ...limpo } : x)));
    return id;
  }
  const item = { id: novoId(), ativa: true, ...limpo, createdAt: new Date().toISOString() };
  gravar(chave, [...lista, item]);
  return item.id;
}

export function salvarMateria({ id, nome, descricao, ativa = true }) {
  const lista = listarMaterias();
  return salvar(KEYS.materias, lista, id, { nome, descricao, ativa }, lista);
}

export function salvarAssunto({ id, materiaId, nome, descricao, ativa = true }) {
  if (!listarMaterias().some((m) => m.id === materiaId)) throw new Error('Matéria não encontrada.');
  const lista = listarAssuntos();
  return salvar(KEYS.assuntos, lista, id, { materiaId, nome, descricao, ativa }, lista.filter((a) => a.materiaId === materiaId));
}

// Itens com registros não são excluídos, para não deixar o histórico inconsistente.
export function excluirMateria(id) {
  if (ler(KEYS.registros, []).some((r) => r.materiaId === id)) {
    throw new Error('Esta matéria tem registros de estudo. Desative-a em vez de excluir.');
  }
  gravarVarios([
    [KEYS.materias, listarMaterias().filter((m) => m.id !== id)],
    [KEYS.assuntos, listarAssuntos().filter((a) => a.materiaId !== id)],
  ]);
}

export function excluirAssunto(id) {
  if (ler(KEYS.registros, []).some((r) => r.assuntoId === id)) {
    throw new Error('Este assunto tem registros de estudo. Desative-o em vez de excluir.');
  }
  gravar(KEYS.assuntos, listarAssuntos().filter((a) => a.id !== id));
}
