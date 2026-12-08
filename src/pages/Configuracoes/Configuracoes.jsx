import { useRef, useState } from 'react';
import { IconExportar, IconImportar } from '../../components/common/icons.js';
import { Card, Confirmacao, useToast } from '../../components/common/ui.jsx';
import { APP, KEYS, SCHEMA_VERSION } from '../../data/config.js';
import { aplicarBackup, baixarBackup, lerBackup, restaurarPadrao } from '../../services/backupService.js';
import { salvarSettings } from '../../services/settingsService.js';
import { tamanhoEmBytes } from '../../services/storageService.js';
import { formatData, formatDecimal } from '../../utils/formatters.js';
import { toISO } from '../../utils/dates.js';

export default function Configuracoes({ app }) {
  const avisar = useToast();
  const arquivo = useRef(null);
  const [importacao, setImportacao] = useState(null);
  const [restaurar, setRestaurar] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const tentar = (acao, sucesso) => {
    try {
      acao();
      app.recarregar();
      avisar(sucesso);
    } catch (e) {
      avisar(e.message, 'erro');
    }
  };

  async function exportar() {
    try {
      if (await baixarBackup()) avisar('Backup exportado.');
    } catch (e) {
      avisar(e.message, 'erro');
    }
  }

  async function escolher(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setOcupado(true);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Arquivo grande demais para um backup (limite de 10 MB).');
      setImportacao({ nome: file.name, dados: lerBackup(await file.text()) });
    } catch (err) {
      avisar(err.message, 'erro');
    } finally {
      setOcupado(false);
    }
  }

  const ultimo = app.registros.map((r) => r.updatedAt).sort().at(-1);

  return (
    <div className="narrow">
      <Card titulo="Preferências de exibição">
        <div className="form-grid">
          <div className="field">
            <label htmlFor="c-periodo">Período inicial do Dashboard</label>
            <select id="c-periodo" value={app.settings.periodoPadrao} onChange={(e) => tentar(() => salvarSettings({ periodoPadrao: e.target.value }), 'Preferência salva.')}>
              <option value="7d">Últimos 7 dias</option><option value="30d">Últimos 30 dias</option><option value="90d">Últimos 90 dias</option><option value="tudo">Todo o período</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="c-pagina">Registros por página no Histórico</label>
            <select id="c-pagina" value={app.settings.itensPorPagina} onChange={(e) => tentar(() => salvarSettings({ itensPorPagina: Number(e.target.value) }), 'Preferência salva.')}>
              <option value="10">10</option><option value="25">25</option><option value="50">50</option>
            </select>
          </div>
        </div>
      </Card>

      <Card titulo="Backup">
        <p className="muted">Os dados ficam somente neste navegador. Exporte um backup com frequência e use-o para levar os dados a outro aparelho.</p>
        <div className="actions">
          <button type="button" className="btn primary" onClick={exportar}><IconExportar aria-hidden="true" /> Exportar backup (JSON)</button>
          <button type="button" className="btn" disabled={ocupado} onClick={() => arquivo.current.click()}>
            <IconImportar aria-hidden="true" /> {ocupado ? 'Lendo arquivo…' : 'Importar backup'}
          </button>
          <input ref={arquivo} type="file" accept=".json,application/json" onChange={escolher} hidden />
        </div>
      </Card>

      <Card titulo="Armazenamento">
        <dl className="facts">
          <div><dt>Registros</dt><dd>{app.registros.length}</dd></div>
          <div><dt>Matérias</dt><dd>{app.materias.length}</dd></div>
          <div><dt>Assuntos</dt><dd>{app.assuntos.length}</dd></div>
          <div><dt>Espaço usado</dt><dd>{formatDecimal(tamanhoEmBytes(Object.values(KEYS)) / 1024)} KB</dd></div>
          <div><dt>Última alteração</dt><dd>{ultimo ? formatData(toISO(new Date(ultimo))) : '—'}</dd></div>
        </dl>
        <p className="muted small">LocalStorage do navegador, estrutura versão {SCHEMA_VERSION}. Limpar os dados de navegação apaga seus registros.</p>
      </Card>

      <Card titulo="Restaurar dados iniciais">
        <p className="muted">Apaga todos os registros e volta à lista inicial de matérias.</p>
        <button type="button" className="btn danger" onClick={() => setRestaurar(true)}>Restaurar dados iniciais</button>
      </Card>

      <Card titulo="Sobre">
        <p><strong>{APP.nome}</strong> · versão {APP.versao}</p>
        <p className="muted">Registre seus estudos. Acompanhe seus resultados. Evolua com estratégia.</p>
      </Card>

      {importacao && (
        <Confirmacao titulo="Substituir os dados atuais?" rotulo="Importar" onClose={() => setImportacao(null)}
          mensagem={`"${importacao.nome}" tem ${importacao.dados.registros.length} registro(s) e ${importacao.dados.materias.length} matéria(s). Os dados atuais (${app.registros.length} registro(s)) serão substituídos.`}
          onConfirm={() => tentar(() => aplicarBackup(importacao.dados), 'Backup importado com sucesso.')} />
      )}
      {restaurar && (
        <Confirmacao titulo="Restaurar dados iniciais?" rotulo="Apagar e restaurar" onClose={() => setRestaurar(false)}
          mensagem={`${app.registros.length} registro(s) serão apagados definitivamente. Exporte um backup antes se quiser guardá-los.`}
          onConfirm={() => tentar(restaurarPadrao, 'Dados iniciais restaurados.')} />
      )}
    </div>
  );
}
