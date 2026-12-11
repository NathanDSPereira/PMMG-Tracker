import { useState } from 'react';
import { BANCAS_SUGERIDAS } from '../../data/config.js';
import { salvarAssunto } from '../../services/materiaService.js';
import { calcularAproveitamento, calcularErros, calcularPercentualErros } from '../../utils/calculations.js';
import { hoje } from '../../utils/dates.js';
import { formatPercent } from '../../utils/formatters.js';
import { validarRegistro } from '../../utils/validators.js';
import { IconMais } from '../common/icons.js';
import { Campo, Formulario, useToast } from '../common/ui.jsx';

const vazio = () => ({
  data: hoje(), materiaId: '', assuntoId: '', banca: '', totalQuestoes: '', acertos: '', tempoEstudo: '', observacoes: '', semQuestoes: false,
});

function doRegistro(r) {
  const semQuestoes = r.totalQuestoes === 0;
  return {
    ...r, assuntoId: r.assuntoId || '', semQuestoes,
    totalQuestoes: semQuestoes ? '' : String(r.totalQuestoes), acertos: semQuestoes ? '' : String(r.acertos),
    tempoEstudo: String(r.tempoEstudo),
  };
}

export default function RegistroForm({ app, registro, onSalvar, onCancelar }) {
  const avisar = useToast();
  const [f, setF] = useState(() => (registro ? doRegistro(registro) : vazio()));
  const [erros, setErros] = useState({});
  const [novoAssunto, setNovoAssunto] = useState(null);

  const set = (campo) => (e) => {
    const valor = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setF((a) => ({ ...a, [campo]: valor, ...(campo === 'materiaId' ? { assuntoId: '' } : {}) }));
    setErros((a) => ({ ...a, [campo]: undefined }));
    if (campo === 'materiaId') setNovoAssunto(null);
  };
  const props = (campo) => ({
    id: `r-${campo}`, value: f[campo], onChange: set(campo),
    'aria-invalid': erros[campo] ? true : undefined,
    'aria-describedby': erros[campo] ? `r-${campo}-erro` : undefined,
  });

  // Itens desativados só aparecem se o registro em edição já os usa.
  const materias = app.materias.filter((m) => m.ativa || m.id === registro?.materiaId);
  const assuntos = app.assuntos.filter((a) => a.materiaId === f.materiaId && (a.ativa || a.id === registro?.assuntoId));
  const bancas = [...new Set([...BANCAS_SUGERIDAS, ...app.registros.map((r) => r.banca).filter(Boolean)])];

  const total = Number(f.totalQuestoes);
  const acertos = Number(f.acertos);
  const calculavel = !f.semQuestoes && f.acertos !== '' && total > 0 && acertos >= 0 && acertos <= total;

  function adicionarAssunto() {
    try {
      const id = salvarAssunto({ materiaId: f.materiaId, nome: novoAssunto });
      app.recarregar();
      setF((a) => ({ ...a, assuntoId: id }));
      setNovoAssunto(null);
      avisar('Assunto cadastrado.');
    } catch (e) {
      avisar(e.message, 'erro');
    }
  }

  function enviar() {
    const encontrados = validarRegistro(f, app);
    setErros(encontrados);
    const primeiro = Object.keys(encontrados)[0];
    if (primeiro) {
      avisar('Corrija os campos destacados.', 'erro');
      document.getElementById(`r-${primeiro}`)?.focus();
      return;
    }
    try {
      onSalvar(f);
      // Mantém data, matéria e banca para registrar a próxima sessão rapidamente.
      if (!registro) setF((a) => ({ ...vazio(), data: a.data, materiaId: a.materiaId, banca: a.banca }));
    } catch (erro) {
      avisar(erro.message, 'erro');
    }
  }

  return (
    <Formulario onEnviar={enviar}>
      <div className="form-grid">
        <Campo rotulo="Data do estudo *" id="r-data" erro={erros.data}>
          <input type="date" max={hoje()} {...props('data')} />
        </Campo>
        <Campo rotulo="Matéria *" id="r-materiaId" erro={erros.materiaId}>
          <select {...props('materiaId')}>
            <option value="">Selecione…</option>
            {materias.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Assunto" id="r-assuntoId" erro={erros.assuntoId}>
          {novoAssunto === null ? (
            <div className="inline">
              <select {...props('assuntoId')} disabled={!f.materiaId}>
                <option value="">{f.materiaId ? 'Não especificado' : 'Escolha a matéria primeiro'}</option>
                {assuntos.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
              </select>
              <button type="button" className="btn icon" disabled={!f.materiaId} onClick={() => setNovoAssunto('')} aria-label="Cadastrar novo assunto" title="Novo assunto">
                <IconMais />
              </button>
            </div>
          ) : (
            <div className="inline">
              <input id="r-assuntoId" autoFocus placeholder="Nome do novo assunto" value={novoAssunto} onChange={(e) => setNovoAssunto(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); adicionarAssunto(); } }} />
              <button type="button" className="btn" onClick={adicionarAssunto}>Adicionar</button>
              <button type="button" className="btn" onClick={() => setNovoAssunto(null)}>Cancelar</button>
            </div>
          )}
        </Campo>
        <Campo rotulo="Banca examinadora" id="r-banca" dica="Opcional">
          <input list="bancas" maxLength={60} autoComplete="off" {...props('banca')} />
          <datalist id="bancas">{bancas.map((b) => <option key={b} value={b} />)}</datalist>
        </Campo>
        <label className="check wide">
          <input type="checkbox" checked={f.semQuestoes} onChange={set('semQuestoes')} />
          Apenas estudo, sem resolver questões
        </label>
        {!f.semQuestoes && (
          <>
            <Campo rotulo="Total de questões *" id="r-totalQuestoes" erro={erros.totalQuestoes}>
              <input type="number" inputMode="numeric" min="1" step="1" {...props('totalQuestoes')} />
            </Campo>
            <Campo rotulo="Acertos *" id="r-acertos" erro={erros.acertos}>
              <input type="number" inputMode="numeric" min="0" step="1" {...props('acertos')} />
            </Campo>
          </>
        )}
        <Campo rotulo="Tempo de estudo (minutos) *" id="r-tempoEstudo" erro={erros.tempoEstudo}
          dica="Obrigatório. Informe 0 se não cronometrou.">
          <input type="number" inputMode="numeric" min="0" step="1" {...props('tempoEstudo')} />
        </Campo>
        <div className="field wide">
          <label htmlFor="r-observacoes">Observações</label>
          <textarea rows="2" maxLength={500} {...props('observacoes')} />
        </div>
      </div>

      {!f.semQuestoes && (
        <output className="preview" aria-live="polite">
          <div><span className="muted small">Erros</span><strong className="bad">{calculavel ? calcularErros(total, acertos) : '—'}</strong></div>
          <div><span className="muted small">% de acertos</span><strong className="ok">{formatPercent(calculavel ? calcularAproveitamento(total, acertos) : null)}</strong></div>
          <div><span className="muted small">% de erros</span><strong className="bad">{formatPercent(calculavel ? calcularPercentualErros(total, acertos) : null)}</strong></div>
        </output>
      )}

      <div className="actions end">
        {onCancelar && <button type="button" className="btn" onClick={onCancelar}>Cancelar</button>}
        <button type="button" className="btn primary" onClick={enviar}>{registro ? 'Salvar alterações' : 'Salvar registro'}</button>
      </div>
    </Formulario>
  );
}
