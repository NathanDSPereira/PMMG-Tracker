import { useState } from 'react';
import { formatBloco, formatNumero, formatPercent } from '../../utils/formatters.js';
import { ALTURA, Dica, EixoX, Grade, M, TabelaDados, useLargura } from './base.jsx';

// Evolução do aproveitamento (0–100%).
export default function LineChart({ serie, titulo }) {
  const [ref, largura] = useLargura();
  const [ativo, setAtivo] = useState(null);
  // O eixo X usa todos os períodos, para o espaçamento refletir o tempo; pontos só onde há questões.
  const todos = serie.pontos;
  const pontos = todos.map((d, i) => ({ ...d, i })).filter((d) => d.aproveitamento !== null);
  const n = todos.length;
  const util = largura - M.left - M.right - 16;
  const x = (i) => M.left + 8 + (n > 1 ? (i * util) / (n - 1) : util / 2);
  const y = (v) => M.top + (1 - v / 100) * (ALTURA - M.top - M.bottom);
  const rotulos = todos.map((p) => formatBloco(p.inicio, serie.granularidade));
  const p = ativo === null ? null : pontos[ativo];

  return (
    <div ref={ref} className="chart">
      {!pontos.length && <p className="muted">Sem questões neste período.</p>}
      {pontos.length > 0 && largura > 0 && (
        <div className="plot">
          <svg width={largura} height={ALTURA} role="img" aria-label={titulo} onPointerLeave={() => setAtivo(null)}>
            <Grade largura={largura} marcas={[0, 25, 50, 75, 100]} y={y} formatar={(v) => `${v}%`} />
            <polyline className="line" points={pontos.map((d) => `${x(d.i)},${y(d.aproveitamento)}`).join(' ')} />
            {pontos.map((d, k) => <circle key={d.inicio} className="dot" cx={x(d.i)} cy={y(d.aproveitamento)} r={ativo === k ? 6 : pontos.length > 40 ? 2 : 4} />)}
            <EixoX rotulos={rotulos} x={x} />
            {pontos.map((d, k) => {
              const faixa = n > 1 ? util / (n - 1) : util;
              const alvo = Math.max(faixa, 16);
              return <rect key={d.inicio} x={x(d.i) - alvo / 2} y={0} width={alvo} height={ALTURA} fill="transparent" onPointerEnter={() => setAtivo(k)} onPointerDown={() => setAtivo(k)} />;
            })}
          </svg>
          {p && (
            <Dica x={x(p.i)} largura={largura}>
              <strong>{formatPercent(p.aproveitamento)}</strong>
              <span>{rotulos[p.i]} · {formatNumero(p.acertos)}/{formatNumero(p.questoes)}</span>
            </Dica>
          )}
        </div>
      )}
      {pontos.length > 0 && <TabelaDados colunas={['Período', 'Questões', 'Acertos', 'Aproveitamento']}
        linhas={pontos.map((d) => [rotulos[d.i], d.questoes, d.acertos, formatPercent(d.aproveitamento)])} />}
    </div>
  );
}
