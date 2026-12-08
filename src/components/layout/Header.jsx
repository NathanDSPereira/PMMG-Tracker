import { IconConfig, IconMenu, IconNovo } from '../common/icons.js';

export default function Header({ titulo, navegar, abrirMenu, menuAberto }) {
  const data = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <header className="header">
      <button type="button" className="btn icon menu-only" onClick={abrirMenu} aria-label="Abrir menu" aria-expanded={menuAberto} aria-controls="menu">
        <IconMenu />
      </button>
      <div className="header-title">
        <h1>{titulo}</h1>
        <span className="muted small">{data}</span>
      </div>
      <button type="button" className="btn primary" onClick={() => navegar('registro')} aria-label="Novo registro">
        <IconNovo aria-hidden="true" /> <span className="hide-sm">Novo registro</span>
      </button>
      <button type="button" className="btn icon" onClick={() => navegar('configuracoes')} aria-label="Configurações">
        <IconConfig />
      </button>
    </header>
  );
}
