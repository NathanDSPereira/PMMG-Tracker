const OPCOES = [['7d', '7 dias'], ['30d', '30 dias'], ['90d', '90 dias'], ['tudo', 'Todo o período'], ['personalizado', 'Personalizado']];

export default function PeriodFilter({ valor, onChange }) {
  const invalido = valor.tipo === 'personalizado' && valor.de && valor.ate && valor.de > valor.ate;
  return (
    <div className="period">
      <div className="segmented" role="group" aria-label="Período">
        {OPCOES.map(([tipo, rotulo]) => (
          <button key={tipo} type="button" aria-pressed={valor.tipo === tipo} onClick={() => onChange({ ...valor, tipo })}>
            {rotulo}
          </button>
        ))}
      </div>
      {valor.tipo === 'personalizado' && (
        <div className="period-custom">
          <label>De <input type="date" value={valor.de || ''} onChange={(e) => onChange({ ...valor, de: e.target.value })} /></label>
          <label>Até <input type="date" value={valor.ate || ''} onChange={(e) => onChange({ ...valor, ate: e.target.value })} /></label>
          {invalido && <span className="field-error" role="alert">A data inicial é posterior à final.</span>}
        </div>
      )}
    </div>
  );
}
