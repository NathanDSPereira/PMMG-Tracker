import { useState } from 'react';
import { formatBloco, formatNumero } from '../../utils/formatters.js';
import { ALTURA, Dica, EixoX, Grade, M, TabelaDados, useLargura } from './base.jsx';

// Quantidade de questões resolvidas por período.
export default function BarChart({ serie, titulo }) {
  const [ref, largura] = useLargura();
  const [ativo, setAtivo] = useState(null);
  const { pontos } = serie;
  const max = Math.max(...pontos.map((p) => p.questoes), 0);
  const passo = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => s * 4 >= max) || Math.ceil(max / 4);
  const topo = passo * 4;
  const faixa = (largura - M.left - M.right) / Math.max(pontos.length, 1);
  const w = Math.max(1, Math.min(32, faixa - 2));
  const x = (i) => M.left + faixa * (i + 0.5);
  const base = ALTURA - M.bottom;
  const y = (v) => M.top + (1 - v / topo) * (base - M.top);
  const rotulos = pontos.map((p) => formatBloco(p.inicio, serie.granularidade));
  const p = ativo === null ? null : pontos[ativo];
  const barra = (i, v) => {
    const h = base - y(v);
    const r = Math.min(4, h, w / 2);
    const e = x(i) - w / 2;
    return `M${e},${base}v${-(h - r)}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}z`;
  };

  return (
    <div ref={ref} className="chart">
      {max === 0 && <p className="muted">Sem questões neste período.</p>}
      {max > 0 && largura > 0 && (
        <div className="plot">
          <svg width={largura} height={ALTURA} role="img" aria-label={titulo} onPointerLeave={() => setAtivo(null)}>
            <Grade largura={largura} marcas={[0, 1, 2, 3, 4].map((i) => i * passo)} y={y} formatar={formatNumero} />
            {pontos.map((d, i) => d.questoes > 0 && <path key={d.inicio} className={`bar ${ativo === i ? 'active' : ''}`} d={barra(i, d.questoes)} />)}
            <EixoX rotulos={rotulos} x={x} />
            {pontos.map((d, i) => <rect key={d.inicio} x={x(i) - faixa / 2} y={0} width={faixa} height={ALTURA} fill="transparent" onPointerEnter={() => setAtivo(i)} onPointerDown={() => setAtivo(i)} />)}
          </svg>
          {p && (
            <Dica x={x(ativo)} largura={largura}>
              <strong>{formatNumero(p.questoes)} questões</strong>
              <span>{serie.granularidade === 'semana' ? 'Semana de ' : ''}{rotulos[ativo]}</span>
            </Dica>
          )}
        </div>
      )}
      {max > 0 && <TabelaDados colunas={['Período', 'Questões']} linhas={pontos.map((d, i) => [rotulos[i], d.questoes])} />}
    </div>
  );
}
