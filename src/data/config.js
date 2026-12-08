export const APP = { nome: 'PMMG Tracker', versao: '1.0.0', concurso: 'Soldado PMMG 2027' };

// Versão da estrutura dos dados gravados (documento, seções 8.3 e 10).
export const SCHEMA_VERSION = 1;

export const KEYS = {
  registros: 'pmmg_tracker_registros',
  materias: 'pmmg_tracker_materias',
  assuntos: 'pmmg_tracker_assuntos',
  settings: 'pmmg_tracker_settings',
};

export const DEFAULT_SETTINGS = { periodoPadrao: '30d', itensPorPagina: 10 };

export const BANCAS_SUGERIDAS = ['FGV', 'FUMARC', 'IBFC', 'CRS/PMMG', 'Cebraspe', 'FCC', 'Vunesp', 'IDECAN'];

// Mínimo de questões para um assunto ser apontado como "maior dificuldade".
export const MIN_QUESTOES_DESTAQUE = 10;
