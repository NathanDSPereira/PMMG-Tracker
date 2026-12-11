import { useState } from 'react';
import { ToastProvider } from './components/common/ui.jsx';
import Header from './components/layout/Header.jsx';
import Sidebar, { SECOES } from './components/layout/Sidebar.jsx';
import { useAppData } from './hooks/useAppData.js';
import { useRoute } from './hooks/useRoute.js';
import Configuracoes from './pages/Configuracoes/Configuracoes.jsx';
import Dashboard from './pages/Dashboard/Dashboard.jsx';
import Estatisticas from './pages/Estatisticas/Estatisticas.jsx';
import Historico from './pages/Historico/Historico.jsx';
import Materias from './pages/Materias/Materias.jsx';
import Registro from './pages/Registro/Registro.jsx';

const PAGINAS = { dashboard: Dashboard, registro: Registro, historico: Historico, materias: Materias, estatisticas: Estatisticas, configuracoes: Configuracoes };
const ROTAS = Object.keys(PAGINAS);

export default function App() {
  const app = useAppData();
  const [rota, navegar] = useRoute(ROTAS, 'dashboard');
  const [menu, setMenu] = useState(false);
  const Pagina = PAGINAS[rota];

  return (
    <ToastProvider>
      <div className="layout">
        <Sidebar rota={rota} navegar={navegar} aberta={menu} fechar={() => setMenu(false)} />
        <div className="main">
          <Header titulo={SECOES.find((s) => s.id === rota).nome} navegar={navegar} abrirMenu={() => setMenu(true)} menuAberto={menu} />
          <main className="content">
            {app.semArmazenamento && <div className="alert" role="alert">O navegador bloqueou o armazenamento local. Nada será salvo.</div>}
            {app.falhas.length > 0 && (
              <div className="alert" role="alert">
                Não foi possível ler parte dos dados ({app.falhas.join(', ')}). Uma cópia foi guardada com o sufixo “_corrompido”. Importe um backup em Configurações.
              </div>
            )}
            {app.problemasRegistros?.length > 0 && (
              <div className="alert" role="alert">
                {app.problemasRegistros.length === 1
                  ? 'Há 1 registro com dados incompletos ou inválidos.'
                  : `Há ${app.problemasRegistros.length} registros com dados incompletos ou inválidos.`}
                {' '}Os registros foram preservados — revise-os no Histórico.
              </div>
            )}
            <Pagina app={app} navegar={navegar} />
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
