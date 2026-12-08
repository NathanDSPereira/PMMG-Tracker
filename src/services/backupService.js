import { APP, DEFAULT_SETTINGS, KEYS, SCHEMA_VERSION } from '../data/config.js';
import { hoje } from '../utils/dates.js';
import { validarBackup } from '../utils/validators.js';
import { dadosIniciais, listarAssuntos, listarMaterias } from './materiaService.js';
import { listarRegistros } from './registroService.js';
import { lerSettings } from './settingsService.js';
import { gravarVarios } from './storageService.js';

export function gerarBackup() {
  return {
    app: 'pmmg-tracker',
    appVersion: APP.versao,
    schemaVersion: SCHEMA_VERSION,
    exportadoEm: new Date().toISOString(),
    dados: { materias: listarMaterias(), assuntos: listarAssuntos(), registros: listarRegistros(), settings: lerSettings() },
  };
}

export function lerBackup(conteudo) {
  let obj;
  try {
    obj = JSON.parse(conteudo);
  } catch {
    throw new Error('Backup inválido: o arquivo não é um JSON legível.');
  }
  const dados = validarBackup(obj, SCHEMA_VERSION);
  const s = obj.dados.settings || {};
  const settings = {
    periodoPadrao: ['7d', '30d', '90d', 'tudo'].includes(s.periodoPadrao) ? s.periodoPadrao : DEFAULT_SETTINGS.periodoPadrao,
    itensPorPagina: [10, 25, 50].includes(s.itensPorPagina) ? s.itensPorPagina : DEFAULT_SETTINGS.itensPorPagina,
  };
  return { ...dados, settings };
}

// Substitui todos os dados pelos do backup já validado.
export function aplicarBackup({ materias, assuntos, registros, settings }) {
  gravarVarios([
    [KEYS.materias, materias],
    [KEYS.assuntos, assuntos],
    [KEYS.registros, registros],
    [KEYS.settings, settings],
  ]);
}

export function restaurarPadrao() {
  aplicarBackup({ ...dadosIniciais(), registros: [], settings: DEFAULT_SETTINGS });
}

// Retorna false se o usuário cancelar.
export async function baixarBackup() {
  const filename = `pmmg-tracker-backup-${hoje()}.json`;
  const data = JSON.stringify(gerarBackup(), null, 2);
  // Quando hospedada em um visualizador com API própria de download, o link comum não funciona.
  if (globalThis.claude?.use) {
    const host = await globalThis.claude.use('downloads');
    if (!host) throw new Error('Esta visualização não permite baixar arquivos. Abra o link em um navegador no computador.');
    try {
      await host.save({ filename, data });
      return true;
    } catch (e) {
      if (e?.code === 'declined') return false;
      throw new Error('Não foi possível baixar o arquivo.');
    }
  }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
