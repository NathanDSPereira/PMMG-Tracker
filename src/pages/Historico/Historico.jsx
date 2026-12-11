import { useState } from 'react';
import { IconEditar, IconExcluir } from '../../components/common/icons.js';
import PeriodFilter from '../../components/common/PeriodFilter.jsx';
import { Card, Confirmacao, Modal, Percentual, Vazio, useToast } from '../../components/common/ui.jsx';
import RegistroForm from '../../components/forms/RegistroForm.jsx';
import { atualizarRegistro, excluirRegistro } from '../../services/registroService.js';
import { calcularAproveitamento, calcularErros, filtrarPorIntervalo, intervaloDoPeriodo, porBanca } from '../../utils/calculations.js';
import { formatData, formatTempo, normalizar } from '../../utils/formatters.js';
import { chaveIdentidade } from '../../utils/registroRegras.js';

const FILTROS = { busca: '', assuntoId: '', banca: '', periodo: { tipo: 'tudo' }, ordem: 'desc' };

export default function Historico({ app, navegar }) {
  const avisar = useToast();
  const [filtros, setFiltros] = useState(FILTROS);
  const [pagina, setPagina] = useState(1);
  const [editando, setEditando] = useState(null);
  const [excluindo, setExcluindo] = useState(null);

  if (!app.registros.length) {
    return (
      <Vazio titulo="O histórico está vazio">
        <button type="button" className="btn primary" onClick={() => navegar('registro')}>Registrar estudo</button>
      </Vazio>
    );
  }

  const set = (campo, valor) => {
    setFiltros((f) => ({ ...f, [campo]: valor }));
    setPagina(1);
  };
  const materia = new Map(app.materias.map((m) => [m.id, m.nome]));
  const assunto = new Map(app.assuntos.map((a) => [a.id, a]));
  const bancas = porBanca(app.registros.filter((r) => r.banca)).sort((a, b) => a.nome.localeCompare(b.nome));

  // Identidade para operações: compara sem alterar o id original.
  const contagemIds = new Map();
  for (const r of app.registros) {
    const chave = chaveIdentidade(r.id);
    if (chave) contagemIds.set(chave, (contagemIds.get(chave) ?? 0) + 1);
  }
  const motivoBloqueio = (r) => {
    const chave = chaveIdentidade(r.id);
    if (!chave) return 'Este registro não tem identificador e não pode ser editado ou excluído com segurança.';
    const n = contagemIds.get(chave) ?? 0;
    if (n > 1) return `Há ${n} registros com este identificador. Editar ou excluir agora poderia afetar o registro errado; a ação foi bloqueada.`;
    return null;
  };

  const lista = filtrarPorIntervalo(app.registros, intervaloDoPeriodo(filtros.periodo))
    .filter((r) => normalizar(materia.get(r.materiaId)).includes(normalizar(filtros.busca)))
    .filter((r) => !filtros.assuntoId || r.assuntoId === filtros.assuntoId)
    .filter((r) => !filtros.banca || normalizar(r.banca) === normalizar(filtros.banca))
    .sort((a, b) => (a.data.localeCompare(b.data) || a.createdAt.localeCompare(b.createdAt)) * (filtros.ordem === 'asc' ? 1 : -1));

  const porPagina = app.settings.itensPorPagina;
  const paginas = Math.max(1, Math.ceil(lista.length / porPagina));
  const atual = Math.min(pagina, paginas);
  const visiveis = lista.slice((atual - 1) * porPagina, atual * porPagina);

  return (
    <>
      <PeriodFilter valor={filtros.periodo} onChange={(p) => set('periodo', p)} />
      <Card>
        <div className="filters">
          <div className="field">
            <label htmlFor="h-busca">Pesquisar matéria</label>
            <input id="h-busca" type="search" value={filtros.busca} onChange={(e) => set('busca', e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="h-assunto">Assunto</label>
            <select id="h-assunto" value={filtros.assuntoId} onChange={(e) => set('assuntoId', e.target.value)}>
              <option value="">Todos</option>
              {app.assuntos.filter((a) => app.registros.some((r) => r.assuntoId === a.id)).map((a) => (
                <option key={a.id} value={a.id}>{a.nome} ({materia.get(a.materiaId)})</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="h-banca">Banca</label>
            <select id="h-banca" value={filtros.banca} onChange={(e) => set('banca', e.target.value)}>
              <option value="">Todas</option>
              {bancas.map((b) => <option key={b.id} value={b.nome}>{b.nome}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="h-ordem">Ordenar por data</label>
            <select id="h-ordem" value={filtros.ordem} onChange={(e) => set('ordem', e.target.value)}>
              <option value="desc">Mais recentes primeiro</option>
              <option value="asc">Mais antigos primeiro</option>
            </select>
          </div>
        </div>
      </Card>

      <Card titulo={`${lista.length} ${lista.length === 1 ? 'registro' : 'registros'}`}
        acoes={<button type="button" className="btn" onClick={() => { setFiltros(FILTROS); setPagina(1); }}>Limpar filtros</button>}>
        {!lista.length ? <p className="muted">Nenhum registro corresponde aos filtros.</p> : (
          <div className="table-scroll">
            <table className="responsive">
              <thead>
                <tr>{['Data', 'Matéria', 'Assunto', 'Banca', 'Total', 'Acertos', 'Erros', 'Tempo', 'Aproveit.', 'Ações'].map((c) => <th key={c} scope="col">{c}</th>)}</tr>
              </thead>
              <tbody>
                {visiveis.map((r) => {
                  const motivo = motivoBloqueio(r);
                  return (
                    <tr key={r._key}>
                      <td data-label="Data">{formatData(r.data)}</td>
                      <td data-label="Matéria">{materia.get(r.materiaId)}</td>
                      <td data-label="Assunto">{assunto.get(r.assuntoId)?.nome ?? '—'}{r.observacoes && <span className="muted small block">{r.observacoes}</span>}</td>
                      <td data-label="Banca">{r.banca || '—'}</td>
                      <td data-label="Total">{r.totalQuestoes}</td>
                      <td data-label="Acertos">{r.acertos}</td>
                      <td data-label="Erros">{calcularErros(r.totalQuestoes, r.acertos)}</td>
                      <td data-label="Tempo">{formatTempo(r.tempoEstudo)}</td>
                      <td data-label="Aproveitamento"><Percentual valor={calcularAproveitamento(r.totalQuestoes, r.acertos)} /></td>
                      <td data-label="Ações" className="row-actions">
                        <button type="button" className="btn icon" aria-disabled={motivo ? 'true' : undefined}
                          onClick={() => {
                            if (motivo) { avisar(motivo, 'erro'); return; }
                            setEditando(r);
                          }}
                          aria-label={motivo ? `Editar registro de ${formatData(r.data)} — ${motivo}` : `Editar registro de ${formatData(r.data)}`}
                          title={motivo ?? 'Editar'}><IconEditar /></button>
                        <button type="button" className="btn icon" aria-disabled={motivo ? 'true' : undefined}
                          onClick={() => {
                            if (motivo) { avisar(motivo, 'erro'); return; }
                            setExcluindo(r);
                          }}
                          aria-label={motivo ? `Excluir registro de ${formatData(r.data)} — ${motivo}` : `Excluir registro de ${formatData(r.data)}`}
                          title={motivo ?? 'Excluir'}><IconExcluir /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {paginas > 1 && (
          <div className="actions end">
            <button type="button" className="btn" disabled={atual === 1} onClick={() => setPagina(atual - 1)}>Anterior</button>
            <span className="muted">Página {atual} de {paginas}</span>
            <button type="button" className="btn" disabled={atual === paginas} onClick={() => setPagina(atual + 1)}>Próxima</button>
          </div>
        )}
      </Card>

      {editando && (
        <Modal titulo="Editar registro" onClose={() => setEditando(null)}>
          <RegistroForm app={app} registro={editando} onCancelar={() => setEditando(null)} onSalvar={(dados) => {
            const motivo = motivoBloqueio(editando);
            if (motivo) { avisar(motivo, 'erro'); return; }
            atualizarRegistro(editando.id, dados);
            app.recarregar();
            setEditando(null);
            avisar('Registro atualizado.');
          }} />
        </Modal>
      )}
      {excluindo && (
        <Confirmacao titulo="Excluir registro?" onClose={() => setExcluindo(null)}
          mensagem={`O registro de ${materia.get(excluindo.materiaId)} em ${formatData(excluindo.data)} será apagado. Esta ação não pode ser desfeita.`}
          onConfirm={() => {
            const motivo = motivoBloqueio(excluindo);
            if (motivo) { avisar(motivo, 'erro'); return; }
            try {
              excluirRegistro(excluindo.id);
              app.recarregar();
              avisar('Registro excluído.');
            } catch (e) {
              avisar(e.message, 'erro');
            }
          }} />
      )}
    </>
  );
}
