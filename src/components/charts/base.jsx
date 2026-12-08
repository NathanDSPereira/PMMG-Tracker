import { useEffect, useRef, useState } from 'react';

export function useLargura() {
  const ref = useRef(null);
  const [largura, setLargura] = useState(0);
  useEffect(() => {
    const obs = new ResizeObserver(([e]) => setLargura(Math.floor(e.contentRect.width)));
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return [ref, largura];
}

export const ALTURA = 220;
export const M = { top: 12, right: 12, bottom: 24, left: 40 };

export function Grade({ largura, marcas, y, formatar }) {
  return marcas.map((v) => (
    <g key={v}>
      <line className="grid-line" x1={M.left} x2={largura - M.right} y1={y(v)} y2={y(v)} />
      <text className="axis" x={M.left - 6} y={y(v) + 4} textAnchor="end">{formatar(v)}</text>
    </g>
  ));
}

export function EixoX({ rotulos, x }) {
  const passo = Math.ceil(rotulos.length / Math.max(1, Math.floor((x(rotulos.length - 1) - x(0)) / 52) || 1));
  return rotulos.map((r, i) =>
    (rotulos.length - 1 - i) % passo === 0 ? <text key={i} className="axis" x={x(i)} y={ALTURA - 6} textAnchor="middle">{r}</text> : null,
  );
}

export function Dica({ x, largura, children }) {
  return <div className="tooltip" style={{ left: Math.min(Math.max(x, 70), largura - 70) }}>{children}</div>;
}

// Alternativa textual de cada gráfico (acessibilidade).
export function TabelaDados({ colunas, linhas }) {
  return (
    <details className="chart-table">
      <summary>Ver dados em tabela</summary>
      <div className="table-scroll">
        <table>
          <thead><tr>{colunas.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{linhas.map((l, i) => <tr key={i}>{l.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}
