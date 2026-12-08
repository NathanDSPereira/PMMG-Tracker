import { MIN_QUESTOES_DESTAQUE } from '../../data/config.js';
import { intervaloDoPeriodo, filtrarPorIntervalo, porAssunto, porMateria, resumir, variacaoAproveitamento } from '../../utils/calculations.js';
import { formatDecimal, formatNumero, formatPercent } from '../../utils/formatters.js';
import { IconAlvo, IconAviso, IconCaiu, IconQuestoes, IconSubiu } from '../common/icons.js';

export default function Highlights({ app, filtrados, anteriores }) {
  const nome = (lista, id) => lista.find((x) => x.id === id)?.nome ?? '—';
  const materias = porMateria(filtrados).filter((m) => m.questoes > 0).sort((a, b) => b.aproveitamento - a.aproveitamento);
  const melhor = materias[0];
  const pior = materias.length > 1 ? materias[materias.length - 1] : null;
  const assuntos = porAssunto(filtrados).filter((a) => a.questoes >= MIN_QUESTOES_DESTAQUE).sort((a, b) => a.aproveitamento - b.aproveitamento);
  const dificil = assuntos[0]?.aproveitamento < 70 ? assuntos[0] : null;
  const semana = resumir(filtrarPorIntervalo(app.registros, intervaloDoPeriodo({ tipo: '7d' })));
  const delta = anteriores ? variacaoAproveitamento(resumir(filtrados), resumir(anteriores)) : null;

  const itens = [
    melhor && { icone: IconSubiu, tom: 'ok', titulo: 'Maior aproveitamento', valor: nome(app.materias, melhor.id), detalhe: formatPercent(melhor.aproveitamento) },
    pior && { icone: IconCaiu, tom: 'bad', titulo: 'Menor aproveitamento', valor: nome(app.materias, pior.id), detalhe: formatPercent(pior.aproveitamento) },
    {
      icone: IconAviso, tom: 'warn', titulo: 'Assunto com maior dificuldade',
      valor: dificil ? nome(app.assuntos, dificil.id) : assuntos.length ? 'Nenhum abaixo de 70%' : 'Sem dados suficientes',
      detalhe: dificil ? `${formatPercent(dificil.aproveitamento)} em ${dificil.questoes} questões` : `Mínimo de ${MIN_QUESTOES_DESTAQUE} questões por assunto`,
    },
    { icone: IconQuestoes, tom: 'accent', titulo: 'Questões nos últimos 7 dias', valor: formatNumero(semana.questoes), detalhe: `${formatNumero(semana.sessoes)} sessões` },
    {
      icone: IconAlvo, tom: delta === null ? 'accent' : delta >= 0 ? 'ok' : 'bad', titulo: 'Evolução vs. período anterior',
      valor: delta === null ? 'Sem comparação' : `${delta > 0 ? '+' : ''}${formatDecimal(delta)} p.p.`,
      detalhe: delta === null ? (anteriores ? 'Faltam questões em um dos períodos' : 'Escolha um período limitado') : 'no aproveitamento',
    },
  ].filter(Boolean);

  return (
    <div className="highlights">
      {itens.map(({ icone: Icone, tom, titulo, valor, detalhe }) => (
        <div key={titulo} className="card highlight">
          <Icone aria-hidden="true" className={tom} />
          <div>
            <span className="muted small">{titulo}</span>
            <strong>{valor}</strong>
            <span className="muted small">{detalhe}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
