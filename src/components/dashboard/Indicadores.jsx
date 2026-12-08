import { formatNumero, formatPercent, formatTempo } from '../../utils/formatters.js';
import { IconAcerto, IconAlvo, IconErro, IconQuestoes, IconTempo } from '../common/icons.js';
import { Stat } from '../common/ui.jsx';

export default function Indicadores({ resumo, children }) {
  return (
    <div className="stats">
      <Stat rotulo="Total de questões" valor={formatNumero(resumo.questoes)} icone={IconQuestoes} tom="accent" />
      <Stat rotulo="Acertos" valor={formatNumero(resumo.acertos)} icone={IconAcerto} tom="ok" />
      <Stat rotulo="Erros" valor={formatNumero(resumo.erros)} icone={IconErro} tom="bad" />
      <Stat rotulo="Aproveitamento" valor={formatPercent(resumo.aproveitamento)} icone={IconAlvo} tom="accent" />
      <Stat rotulo="Tempo de estudo" valor={formatTempo(resumo.tempo)} icone={IconTempo} tom="accent" />
      {children}
    </div>
  );
}
