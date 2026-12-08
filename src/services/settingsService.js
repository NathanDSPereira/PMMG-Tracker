import { DEFAULT_SETTINGS, KEYS } from '../data/config.js';
import { gravar, ler } from './storageService.js';

export const lerSettings = () => ({ ...DEFAULT_SETTINGS, ...ler(KEYS.settings, {}) });
export const salvarSettings = (parcial) => gravar(KEYS.settings, { ...lerSettings(), ...parcial });
