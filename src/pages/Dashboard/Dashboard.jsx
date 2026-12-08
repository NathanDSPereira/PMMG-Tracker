import { useState } from 'react';
import BarChart from '../../components/charts/BarChart.jsx';
import Donut from '../../components/charts/Donut.jsx';
import { Comparacao, Empilhadas } from '../../components/charts/HBars.jsx';
import LineChart from '../../components/charts/LineChart.jsx';
import PeriodFilter from '../../components/common/PeriodFilter.jsx';
import { Card, Vazio } from '../../components/common/ui.jsx';
import Highlights from '../../components/dashboard/Highlights.jsx';
import Indicadores from '../../components/dashboard/Indicadores.jsx';
import { filtrarPorIntervalo, intervaloAnterior, intervaloDoPeriodo, porMateria, resumir, serieTemporal } from '../../utils/calculations.js';

export default function Dashboard({ app, navegar }) {
  const [periodo, setPeriodo] = useState({ tipo: app.settings.periodoPadrao });

  if (!app.registros.length) {
    return (
      <Vazio titulo="Nenhum estudo registrado ainda">
        <p className="muted">Registre sua primeira sessão para ver indicadores e gráficos.</p>
        <button type="button" className="btn primary" onClick={() => navegar('registro')}>Registrar estudo</button>
      </Vazio>
    );
  }

  const intervalo = intervaloDoPeriodo(periodo);
  const filtrados = filtrarPorIntervalo(app.registros, intervalo);
  const anterior = intervaloAnterior(intervalo);
  const resumo = resumir(filtrados);
  const serie = serieTemporal(filtrados, intervalo);
  const materias = porMateria(filtrados)
    .filter((m) => m.questoes > 0)
    .map((m) => ({ ...m, nome: app.materias.find((x) => x.id === m.id)?.nome ?? '—' }));
  const unidade = { dia: 'dia', semana: 'semana', mes: 'mês' }[serie.granularidade];

  return (
    <>
      <PeriodFilter valor={periodo} onChange={setPeriodo} />
      {!filtrados.length ? (
        <Vazio titulo="Nenhum registro neste período"><p className="muted">Escolha outro período.</p></Vazio>
      ) : (
        <>
          <Indicadores resumo={resumo} />
          <Highlights app={app} filtrados={filtrados} anteriores={anterior && filtrarPorIntervalo(app.registros, anterior)} />
          <div className="grid-2">
            <Card titulo={`Evolução do aproveitamento por ${unidade}`}><LineChart serie={serie} titulo="Evolução do percentual de acertos" /></Card>
            <Card titulo={`Questões resolvidas por ${unidade}`}><BarChart serie={serie} titulo="Questões resolvidas por período" /></Card>
            <Card titulo="Distribuição de acertos e erros"><Donut resumo={resumo} /></Card>
            <Card titulo="Desempenho por matéria">
              {materias.length ? <Empilhadas itens={[...materias].sort((a, b) => b.questoes - a.questoes)} /> : <p className="muted">Sem questões neste período.</p>}
            </Card>
            <Card titulo="Comparação entre matérias" className="span-2">
              {materias.length ? (
                <>
                  <Comparacao itens={[...materias].sort((a, b) => b.aproveitamento - a.aproveitamento)} referencia={resumo.aproveitamento} />
                  <p className="muted small">A linha vertical marca o aproveitamento geral do período.</p>
                </>
              ) : <p className="muted">Sem questões neste período.</p>}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
