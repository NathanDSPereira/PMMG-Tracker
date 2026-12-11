import { useCallback, useEffect, useState } from 'react';
import { listarAssuntos, listarMaterias, inicializar } from '../services/materiaService.js';
import { lerRegistros } from '../services/registroService.js';
import { lerSettings } from '../services/settingsService.js';
import { chavesComFalha, disponivel, observar } from '../services/storageService.js';

function carregar() {
  const materias = [...listarMaterias()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const assuntos = [...listarAssuntos()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const { registros, problemas } = lerRegistros({ materias, assuntos });
  const dados = { registros, materias, assuntos, settings: lerSettings() };
  return { ...dados, falhas: chavesComFalha(), problemasRegistros: problemas };
}

// Estado único: toda gravação passa por recarregar(), o que atualiza indicadores e gráficos (6.5).
export function useAppData() {
  // Verificado uma única vez por sessão: recarregar nunca escreve no storage (F11).
  const [semArmazenamento] = useState(() => !disponivel());
  const [dados, setDados] = useState(() => {
    try {
      inicializar();
    } catch { /* o aviso de armazenamento indisponível cobre este caso */ }
    return carregar();
  });
  const recarregar = useCallback(() => setDados(carregar()), []);
  useEffect(() => observar(recarregar), [recarregar]);
  return { ...dados, semArmazenamento, recarregar };
}
