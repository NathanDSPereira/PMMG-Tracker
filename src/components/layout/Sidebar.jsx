import { APP } from '../../data/config.js';
import { IconConfig, IconDashboard, IconEstatisticas, IconFechar, IconHistorico, IconMarca, IconMaterias, IconNovo } from '../common/icons.js';

export const SECOES = [
  { id: 'dashboard', nome: 'Dashboard', icone: IconDashboard },
  { id: 'registro', nome: 'Novo registro', icone: IconNovo },
  { id: 'historico', nome: 'Histórico', icone: IconHistorico },
  { id: 'materias', nome: 'Matérias', icone: IconMaterias },
  { id: 'estatisticas', nome: 'Estatísticas', icone: IconEstatisticas },
  { id: 'configuracoes', nome: 'Configurações', icone: IconConfig },
];

export default function Sidebar({ rota, navegar, aberta, fechar }) {
  return (
    <>
      {aberta && <div className="backdrop" onClick={fechar} />}
      <aside id="menu" className={`sidebar ${aberta ? 'open' : ''}`}>
        <div className="brand">
          <IconMarca aria-hidden="true" />
          <div>
            <strong>{APP.nome}</strong>
            <span className="muted small">{APP.concurso}</span>
          </div>
          <button type="button" className="btn icon menu-only" onClick={fechar} aria-label="Fechar menu"><IconFechar /></button>
        </div>
        <nav aria-label="Principal">
          {SECOES.map(({ id, nome, icone: Icone }) => (
            <button key={id} type="button" className="nav-item" aria-current={rota === id ? 'page' : undefined} onClick={() => { navegar(id); fechar(); }}>
              <Icone aria-hidden="true" />
              {nome}
            </button>
          ))}
        </nav>
        <p className="muted small disclaimer">Ferramenta de estudo independente, sem vínculo oficial com a PMMG.</p>
      </aside>
    </>
  );
}
