import { formatNumero, formatPercent } from '../../utils/formatters.js';

export default function Donut({ resumo }) {
  const { acertos, erros, questoes, aproveitamento, percentualErros } = resumo;
  if (!questoes) return <p className="muted">Sem questões neste período.</p>;
  const R = 60;
  const C = 2 * Math.PI * R;
  const gap = acertos && erros ? 3 : 0;
  const arco = (valor) => Math.max((valor / questoes) * C - gap, 0);
  return (
    <div className="donut">
      <svg viewBox="0 0 160 160" width="170" height="170" role="img" aria-label={`${acertos} acertos e ${erros} erros`}>
        <g transform="rotate(-90 80 80)" fill="none" strokeWidth="22">
          <circle cx="80" cy="80" r={R} className="arc good" strokeDasharray={`${arco(acertos)} ${C}`} />
          <circle cx="80" cy="80" r={R} className="arc wrong" strokeDasharray={`${arco(erros)} ${C}`} strokeDashoffset={-(acertos / questoes) * C} />
        </g>
        <text x="80" y="82" textAnchor="middle" className="donut-value">{formatPercent(aproveitamento)}</text>
        <text x="80" y="100" textAnchor="middle" className="axis">de acertos</text>
      </svg>
      <div className="legend column">
        <span><i className="good" /> Acertos: {formatNumero(acertos)} ({formatPercent(aproveitamento)})</span>
        <span><i className="wrong" /> Erros: {formatNumero(erros)} ({formatPercent(percentualErros)})</span>
      </div>
    </div>
  );
}
