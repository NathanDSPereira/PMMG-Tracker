import { useState } from 'react';
import { IconEditar, IconExcluir, IconMais } from '../../components/common/icons.js';
import { Campo, Card, Confirmacao, Formulario, Modal, Percentual, Vazio, useToast } from '../../components/common/ui.jsx';
import { excluirAssunto, excluirMateria, salvarAssunto, salvarMateria } from '../../services/materiaService.js';
import { resumir } from '../../utils/calculations.js';
import { formatNumero, formatTempo } from '../../utils/formatters.js';

function ItemForm({ item, tipo, onSalvar, onClose }) {
  const [f, setF] = useState({ nome: '', descricao: '', ativa: true, ...item });
  const [erro, setErro] = useState('');
  function enviar() {
    try {
      onSalvar(f);
      onClose();
    } catch (err) {
      setErro(err.message);
    }
  }
  return (
    <Modal titulo={`${item.id ? 'Editar' : tipo === 'matéria' ? 'Nova' : 'Novo'} ${tipo}`} onClose={onClose}>
      <Formulario onEnviar={enviar}>
        <Campo rotulo="Nome *" id="i-nome" erro={erro}>
          <input id="i-nome" autoFocus maxLength={80} value={f.nome} onChange={(e) => { setF({ ...f, nome: e.target.value }); setErro(''); }} />
        </Campo>
        <Campo rotulo="Descrição" id="i-desc">
          <textarea id="i-desc" rows="2" maxLength={300} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} />
        </Campo>
        <label className="check">
          <input type="checkbox" checked={f.ativa} onChange={(e) => setF({ ...f, ativa: e.target.checked })} />
          Disponível para novos registros
        </label>
        <div className="actions end">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button type="button" className="btn primary" onClick={enviar}>Salvar</button>
        </div>
      </Formulario>
    </Modal>
  );
}

export default function Materias({ app }) {
  const avisar = useToast();
  const [selecionada, setSelecionada] = useState(null);
  const [form, setForm] = useState(null);
  const [excluir, setExcluir] = useState(null);
  const materia = app.materias.find((m) => m.id === selecionada) ?? app.materias[0];
  const assuntos = app.assuntos.filter((a) => a.materiaId === materia?.id);
  const desempenho = (campo, id) => resumir(app.registros.filter((r) => r[campo] === id));

  const salvar = (tipo) => (dados) => {
    const id = tipo === 'matéria' ? salvarMateria(dados) : salvarAssunto(dados);
    app.recarregar();
    if (tipo === 'matéria') setSelecionada(id);
    avisar(`${tipo === 'matéria' ? 'Matéria salva' : 'Assunto salvo'} com sucesso.`);
  };

  function confirmarExclusao() {
    try {
      (excluir.tipo === 'matéria' ? excluirMateria : excluirAssunto)(excluir.item.id);
      app.recarregar();
      avisar('Excluído com sucesso.');
    } catch (e) {
      avisar(e.message, 'erro');
    }
  }

  const botoes = (tipo, item) => (
    <span className="row-actions">
      <button type="button" className="btn icon" onClick={() => setForm({ tipo, item })} aria-label={`Editar ${item.nome}`} title="Editar"><IconEditar /></button>
      <button type="button" className="btn icon" onClick={() => setExcluir({ tipo, item })} aria-label={`Excluir ${item.nome}`} title="Excluir"><IconExcluir /></button>
    </span>
  );
  const resumoMateria = materia && desempenho('materiaId', materia.id);

  return (
    <>
      <div className="split">
        <Card titulo="Matérias" acoes={<button type="button" className="btn primary" onClick={() => setForm({ tipo: 'matéria', item: {} })}><IconMais aria-hidden="true" /> Nova matéria</button>}>
          {!app.materias.length ? <p className="muted">Nenhuma matéria cadastrada.</p> : (
            <ul className="list">
              {app.materias.map((m) => (
                <li key={m.id}>
                  <button type="button" className="list-item" aria-current={m.id === materia.id ? 'true' : undefined} onClick={() => setSelecionada(m.id)}>
                    <span>{m.nome}{!m.ativa && <span className="tag">desativada</span>}</span>
                    <Percentual valor={desempenho('materiaId', m.id).aproveitamento} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="muted small">Lista inicial sugerida. Revise quando o edital oficial de 2027 for publicado.</p>
        </Card>

        {!materia ? <Vazio titulo="Cadastre sua primeira matéria" /> : (
          <div>
            <Card titulo={materia.nome} acoes={botoes('matéria', materia)}>
              {materia.descricao && <p className="muted">{materia.descricao}</p>}
              <dl className="facts">
                <div><dt>Questões</dt><dd>{formatNumero(resumoMateria.questoes)}</dd></div>
                <div><dt>Acertos</dt><dd>{formatNumero(resumoMateria.acertos)}</dd></div>
                <div><dt>Erros</dt><dd>{formatNumero(resumoMateria.erros)}</dd></div>
                <div><dt>Aproveitamento</dt><dd><Percentual valor={resumoMateria.aproveitamento} /></dd></div>
                <div><dt>Tempo</dt><dd>{formatTempo(resumoMateria.tempo)}</dd></div>
              </dl>
            </Card>
            <Card titulo="Assuntos" acoes={<button type="button" className="btn" onClick={() => setForm({ tipo: 'assunto', item: { materiaId: materia.id } })}><IconMais aria-hidden="true" /> Novo assunto</button>}>
              {!assuntos.length ? <p className="muted">Nenhum assunto cadastrado nesta matéria.</p> : (
                <ul className="list">
                  {assuntos.map((a) => {
                    const r = desempenho('assuntoId', a.id);
                    return (
                      <li key={a.id} className="list-row">
                        <span>
                          {a.nome}{!a.ativa && <span className="tag">desativado</span>}
                          <span className="muted small block">{a.descricao || `${formatNumero(r.questoes)} questões`}</span>
                        </span>
                        <Percentual valor={r.aproveitamento} />
                        {botoes('assunto', a)}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        )}
      </div>

      {form && <ItemForm item={form.item} tipo={form.tipo} onSalvar={salvar(form.tipo)} onClose={() => setForm(null)} />}
      {excluir && (
        <Confirmacao titulo={`Excluir ${excluir.tipo}?`} onClose={() => setExcluir(null)} onConfirm={confirmarExclusao}
          mensagem={excluir.tipo === 'matéria' ? `"${excluir.item.nome}" e seus assuntos serão apagados.` : `"${excluir.item.nome}" será apagado.`} />
      )}
    </>
  );
}
