import { formatNumero, formatPercent } from '../../utils/formatters.js';

// Barras horizontais em HTML: aproveitamento por item, com linha de referência opcional.
export function Comparacao({ itens, referencia = null }) {
  return (
    <ul className="hbars">
      {itens.map((i) => (
        <li key={i.id}>
          <div className="hbar-label"><span>{i.nome}</span><strong>{formatPercent(i.aproveitamento)}</strong></div>
          <div className="track">
            <div className="fill accent" style={{ width: `${i.aproveitamento ?? 0}%` }} />
            {referencia !== null && <div className="ref" style={{ left: `${referencia}%` }} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

// Volume de acertos e erros por item (barra empilhada).
export function Empilhadas({ itens }) {
  const max = Math.max(...itens.map((i) => i.questoes), 1);
  return (
    <>
      <Legenda />
      <ul className="hbars">
        {itens.map((i) => (
          <li key={i.id}>
            <div className="hbar-label">
              <span>{i.nome}</span>
              <span className="muted">{formatNumero(i.acertos)} acertos · {formatNumero(i.erros)} erros</span>
            </div>
            <div className="stack" style={{ width: `${(i.questoes / max) * 100}%` }}>
              {i.acertos > 0 && <div className="fill good" style={{ flexGrow: i.acertos }} />}
              {i.erros > 0 && <div className="fill wrong" style={{ flexGrow: i.erros }} />}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Legenda() {
  return (
    <div className="legend">
      <span><i className="good" /> Acertos</span>
      <span><i className="wrong" /> Erros</span>
    </div>
  );
}
