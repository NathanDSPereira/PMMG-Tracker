import { useState } from 'react';
import { Comparacao } from '../../components/charts/HBars.jsx';
import LineChart from '../../components/charts/LineChart.jsx';
import PeriodFilter from '../../components/common/PeriodFilter.jsx';
import { Card, Percentual, Stat, Vazio } from '../../components/common/ui.jsx';
import Indicadores from '../../components/dashboard/Indicadores.jsx';
import { filtrarPorIntervalo, intervaloAnterior, intervaloDoPeriodo, porAssunto, porBanca, porMateria, resumir, serieTemporal, variacaoAproveitamento } from '../../utils/calculations.js';
import { hoje } from '../../utils/dates.js';
import { formatDecimal, formatNumero, formatPercent, formatTempo } from '../../utils/formatters.js';

function Tabela({ coluna, linhas, extra }) {
  return (
    <div className="table-scroll">
      <table className="responsive">
        <thead>
          <tr>{[coluna, 'Questões', 'Acertos', 'Erros', 'Aproveit.', extra.titulo].map((c) => <th key={c} scope="col">{c}</th>)}</tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.id}>
              <td data-label={coluna}>{l.nome}</td>
              <td data-label="Questões">{formatNumero(l.questoes)}</td>
              <td data-label="Acertos">{formatNumero(l.acertos)}</td>
              <td data-label="Erros">{formatNumero(l.erros)}</td>
              <td data-label="Aproveitamento"><Percentual valor={l.aproveitamento} /></td>
              <td data-label={extra.titulo}>{extra.valor(l)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const sinal = (v, sufixo = '') => (v === null ? '—' : `${v > 0 ? '+' : ''}${formatDecimal(v)}${sufixo}`);

function ComparacaoPeriodos({ registros }) {
  const inicial = intervaloDoPeriodo({ tipo: '30d' }, hoje());
  const [a, setA] = useState(intervaloAnterior(inicial));
  const [b, setB] = useState(inicial);
  const ra = resumir(filtrarPorIntervalo(registros, a));
  const rb = resumir(filtrarPorIntervalo(registros, b));
  const delta = variacaoAproveitamento(rb, ra);
  const campos = (rotulo, v, setV) => (
    <fieldset className="period-custom">
      <legend>{rotulo}</legend>
      <label>De <input type="date" value={v.de || ''} onChange={(e) => setV({ ...v, de: e.target.value })} /></label>
      <label>Até <input type="date" value={v.ate || ''} onChange={(e) => setV({ ...v, ate: e.target.value })} /></label>
    </fieldset>
  );
  const linhas = [
    ['Questões', formatNumero(ra.questoes), formatNumero(rb.questoes), sinal(rb.questoes - ra.questoes)],
    ['Acertos', formatNumero(ra.acertos), formatNumero(rb.acertos), sinal(rb.acertos - ra.acertos)],
    ['Aproveitamento', formatPercent(ra.aproveitamento), formatPercent(rb.aproveitamento), sinal(delta, ' p.p.')],
    ['Tempo', formatTempo(ra.tempo), formatTempo(rb.tempo), sinal(rb.tempo - ra.tempo, ' min')],
  ];
  const tendencia = delta === null ? 'Faltam questões em um dos períodos para indicar tendência.'
    : Math.abs(delta) < 0.05 ? 'Aproveitamento estável.' : delta > 0 ? 'Tendência de melhora.' : 'Tendência de queda.';
  return (
    <Card titulo="Comparação entre períodos">
      <div className="compare">{campos('Período A', a, setA)}{campos('Período B', b, setB)}</div>
      <div className="table-scroll">
        <table>
          <thead><tr>{['Indicador', 'Período A', 'Período B', 'Variação'].map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{linhas.map((l) => <tr key={l[0]}>{l.map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className={delta === null ? 'muted' : delta >= 0 ? 'ok' : 'bad'}>{tendencia}</p>
    </Card>
  );
}

export default function Estatisticas({ app, navegar }) {
  const [periodo, setPeriodo] = useState({ tipo: 'tudo' });
  const [granularidade, setGranularidade] = useState('auto');
  const [materiaId, setMateriaId] = useState('');
  const [assuntoId, setAssuntoId] = useState('');

  if (!app.registros.length) {
    return (
      <Vazio titulo="Ainda não há dados para analisar">
        <button type="button" className="btn primary" onClick={() => navegar('registro')}>Registrar estudo</button>
      </Vazio>
    );
  }

  const intervalo = intervaloDoPeriodo(periodo);
  const filtrados = filtrarPorIntervalo(app.registros, intervalo);
  const resumo = resumir(filtrados);
  const nomear = (lista) => (g) => ({ ...g, nome: lista.find((x) => x.id === g.id)?.nome ?? '—' });
  const materias = porMateria(filtrados).map(nomear(app.materias)).sort((a, b) => b.questoes - a.questoes);
  const materiaAtual = materias.find((m) => m.id === materiaId) ?? materias[0];
  const assuntos = materiaAtual ? porAssunto(materiaAtual.registros).map(nomear(app.assuntos)).sort((a, b) => b.questoes - a.questoes) : [];
  const assuntoAtual = assuntos.find((a) => a.id === assuntoId) ?? assuntos[0];
  const bancas = porBanca(filtrados).filter((b) => b.questoes > 0).sort((a, b) => b.questoes - a.questoes);
  const serieDe = (lista) => serieTemporal(lista, intervalo, granularidade);

  return (
    <>
      <PeriodFilter valor={periodo} onChange={setPeriodo} />
      {!filtrados.length ? <Vazio titulo="Nenhum registro neste período" /> : (
        <>
          <Indicadores resumo={resumo}>
            <Stat rotulo="Média por sessão" valor={formatDecimal(resumo.mediaQuestoes)} detalhe="questões" />
          </Indicadores>

          <Card titulo="Evolução temporal" acoes={
            <label className="inline">Agrupar por
              <select value={granularidade} onChange={(e) => setGranularidade(e.target.value)}>
                <option value="auto">Automático</option><option value="dia">Dia</option><option value="semana">Semana</option><option value="mes">Mês</option>
              </select>
            </label>}>
            <LineChart serie={serieDe(filtrados)} titulo="Evolução geral do aproveitamento" />
          </Card>

          <Card titulo="Por matéria">
            <Tabela coluna="Matéria" linhas={materias} extra={{ titulo: 'Tempo', valor: (l) => formatTempo(l.tempo) }} />
          </Card>

          <Card titulo="Detalhe da matéria" acoes={
            <select aria-label="Matéria analisada" value={materiaAtual.id} onChange={(e) => { setMateriaId(e.target.value); setAssuntoId(''); }}>
              {materias.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>}>
            <h3>Evolução do desempenho</h3>
            <LineChart serie={serieDe(materiaAtual.registros)} titulo={`Evolução em ${materiaAtual.nome}`} />
            <h3>Por assunto</h3>
            {!assuntos.length ? <p className="muted">Não há registros com assunto informado nesta matéria.</p> : (
              <>
                <Tabela coluna="Assunto" linhas={assuntos} extra={{ titulo: 'Vs. matéria', valor: (l) => sinal(variacaoAproveitamento(l, materiaAtual), ' p.p.') }} />
                <h3>Comparação entre assuntos</h3>
                <Comparacao itens={assuntos.filter((a) => a.questoes > 0).sort((a, b) => b.aproveitamento - a.aproveitamento)} referencia={materiaAtual.aproveitamento} />
                <p className="muted small">A linha vertical marca o aproveitamento da matéria.</p>
                <h3>Evolução do assunto</h3>
                <select aria-label="Assunto analisado" value={assuntoAtual.id} onChange={(e) => setAssuntoId(e.target.value)}>
                  {assuntos.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
                </select>
                <LineChart serie={serieDe(assuntoAtual.registros)} titulo={`Evolução em ${assuntoAtual.nome}`} />
              </>
            )}
          </Card>

          <Card titulo="Por banca examinadora">
            {!bancas.length ? <p className="muted">Sem questões neste período.</p> : (
              <Tabela coluna="Banca" linhas={bancas} extra={{ titulo: 'Sessões', valor: (l) => l.sessoes }} />
            )}
          </Card>
        </>
      )}
      <ComparacaoPeriodos registros={app.registros} />
    </>
  );
}
