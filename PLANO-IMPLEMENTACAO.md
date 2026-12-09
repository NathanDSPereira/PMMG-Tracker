# PLANO DE IMPLEMENTAÇÃO — PMMG TRACKER

> **Natureza:** planejamento técnico. Nenhum código-fonte foi alterado, criado ou removido nesta etapa.
> **Fonte primária:** Relatório de Auditoria Técnica (achados **F01–F45**), derivado do inventário do agente Explore e de verificação direta do código.
> **Base preservada:** React 19 + Vite 7 + JavaScript + CSS + LocalStorage + build standalone offline. Sem backend, autenticação ou banco externo.
> **Data:** 08/12/2026
> **Destino:** `C:\Users\nathan.pereira\.opencode\plan\PLANO-IMPLEMENTACAO.md`
> **Uso:** o agente Build deve executar **uma tarefa por vez** (T-01 → T-27), respeitando as dependências da seção 5.

---

## 0. PREMISSAS, RESTRIÇÕES E NÃO-OBJETIVOS

### 0.1 Premissas
1. A arquitetura atual atende ao porte do projeto e **não será reconstruída**.
2. O app permanece 100% offline, inclusive em `dist-standalone/PMMG Tracker.html` (file://).
3. O `storageService` continua sendo o único ponto de acesso ao LocalStorage.
4. Correções são incrementais e localizadas; nenhuma funcionalidade existente será removida.
5. Toda alteração mantém compatibilidade com os dados já gravados ou fornece migração explícita.
6. O formato de backup pode evoluir somente com versionamento e migração.
7. Os 45 achados do relatório são a fonte de verdade. Itens de consolidação (F43, F45) não são defeitos novos, mas permanecem na matriz por rastreabilidade.

### 0.2 Restrições
- Não adicionar dependências de runtime sem justificativa demonstrável. Dependências de desenvolvimento (testes/lint) são permitidas em `devDependencies`.
- Não fazer grandes refatorações (troca de estado global, TypeScript integral, biblioteca de rotas) nesta rodada; onde o relatório sugere, o plano indica a parte adiada e a mitigação.
- Não alterar contratos de dados sem migração e teste.
- Não tratar o artefato gerado como fonte de verdade.

### 0.3 Não-objetivos
- Backend, login, multiusuário, banco de dados, sincronização em nuvem.
- Criptografia do LocalStorage (ganho baixo sem segredo do usuário; ver F36).
- Virtualização de listas e Web Worker de importação nesta rodada (registrados como evolução opcional em T-12/T-14).

---

## 1. SUMÁRIO EXECUTIVO

- **Achados no relatório:** 45 (F01–F45), todos presentes na matriz da seção 3.
- **Fases:** 4 (P0 a P3) e **27 tarefas** (T-01–T-27).
- **Distribuição dos achados por fase:**
  - **P0 (críticos/integridade):** F03, F11, F12, F14, F16, F21, F37, F44 → tarefas T-01 a T-04.
  - **P1 (estabilidade/regras):** F05, F07, F10, F13, F15, F17, F18, F20, F23, F24, F28, F30, F31, F32, F38, F41 → T-05 a T-15.
  - **P2 (arquitetura/testes/perf/segurança):** F06, F08, F19, F26, F36, F39, F40, F42, F02 → T-16 a T-21.
  - **P3 (UI/a11y/docs/refino):** F01, F22, F25, F27, F29, F33, F34, F35, F45 → T-22 a T-26.
  - **Adiados com mitigação:** F04, F09 (T-27); parte de F02 (TypeScript) dentro de T-18.
- **Reordenações justificadas:** F05 e F44 foram antecipados para P0/P1 porque são dependência técnica das correções de storage e rotas; F30/F31/F32 foram para P1 por serem robustez operacional, não estética.
- **Diagnóstico:** a base é sólida (camadas claras, storage único, rollback transacional, cálculos centralizados, 10 testes de regras). Os riscos concentram-se em robustez de execução (loop entre abas, leitura sem validação, ausência de Error Boundary), integridade de dados (backup e settings) e consistência de regras/escopo.

---

## 2. CONVENÇÕES DO DOCUMENTO

- **ID de achado:** `Fxx` — idêntico ao relatório original, sem renumerar.
- **ID de tarefa:** `T-xx` — agrupamento executável; pode conter mais de um achado, mas cada achado mantém sua própria linha na matriz.
- **Prioridade:** Crítica / Alta / Média / Baixa (conforme relatório; quando o relatório indicou faixa, ex. “Baixa/Média”, foi mantida a faixa).
- **Definição de pronto (DoD) global:** tarefa concluída somente com (a) código implementado, (b) teste automatizado quando o comportamento for testável sem DOM, (c) verificação manual descrita na tarefa, (d) `npm test` verde, (e) nenhuma regressão nas demais telas.
- **Estratégia de teste por camada:**
  - Regras/cálculos/serviços/storage: `node --test` (padrão atual) e, a partir de T-18, Vitest para o que exigir DOM.
  - Componentes/fluxos: Vitest + Testing Library (novo, `devDependencies`).
  - Fluxo crítico ponta a ponta: roteiro manual documentado; Playwright apenas como opção futura (não obrigatório nesta rodada).
- **Ambientes de verificação:** `npm run dev` (localhost), `npm run standalone` (file://) e `npm test`.

---

## 3. MATRIZ DE RASTREABILIDADE (F01–F45)

> Colunas: **ID** · Problema · Arquivos/componentes · Causa · Consequência/risco · **Pri.** · Ação proposta · **Fase/Tarefa** · Critério de conclusão.

| ID | Problema | Arquivos/componentes | Causa | Consequência/risco | Pri. | Ação proposta | Fase/Tarefa | Concluído quando |
|---|---|---|---|---|---|---|---|---|
| F01 | Artefato gerado versionado e documentação desatualizada | `dist-standalone/PMMG Tracker.html`; `README.md:3,22-30`; `.gitignore:1-2` | Build commitado; `pagina.html` ausente; README cita `pmmg-tracker.md` inexistente e diz que o Vite “ainda não foi executado” | Artefato defasado sem detecção; documentação contradiz o repositório | Baixa | Gerar artefato em release/CI; corrigir README; incluir doc de referência ou remover a citação | T-22 (P3) | README sem links/referências quebradas; processo de geração do artefato documentado e reproduzível |
| F02 | Sem tipagem, lint, formatação, CI ou `engines`; versão duplicada | `package.json:1-23`; ausência de `tsconfig`/`eslint.config.*`/`.prettierrc`/workflows; `src/data/config.js:1` | JavaScript puro sem verificação estática; requisito Node 20.19+ não declarado | Erros de tipo/typo só em runtime; onboarding e expansão frágeis; build em Node incompatível | Média | Adicionar `engines`, ESLint+Prettier (ou Biome), CI com `test`+`build`, JSDoc/`checkJs`; fonte única de versão (TypeScript integral adiado) | T-18 (P2) | `npm run lint` e `format:check` existem; CI verde em test+build; `engines` presente; versão vinda de uma única fonte |
| F03 | Sem Error Boundary | `src/main.jsx:1-6`; `src/App.jsx:17-42` | Nenhum boundary de render | Qualquer exceção de render gera tela branca e bloqueia até o acesso a Configurações/recuperação | Alta | Criar `ErrorBoundary` no topo com fallback, “recarregar” e “restaurar/importar backup”; opcionalmente por página | T-03 (P0) | Exceção forçada em uma página exibe fallback funcional e permite recarregar/recuperar sem tela branca |
| F04 | Recarga integral do estado a cada gravação/evento | `src/hooks/useAppData.js:7-27` | `recarregar()` relê e reparseia as 4 chaves e substitui `app` inteiro | Re-render global, `JSON.parse` integral, identidade nova mesmo quando só `settings` muda | Média | Inválidação por domínio/seletores, `useReducer`/contexto e memoização (refatoração ampla adiada; mitigação imediata) | T-14 (mitigação) / T-27 (adiado) | Nenhuma agregação é recalculada sem mudança de dados (`useMemo` verificável); re-render desnecessário eliminado ou reduzido |
| F05 | Registro de rotas duplicado e frágil | `src/App.jsx:14-15,28`; `src/components/layout/Sidebar.jsx:4-11` | Rotas em `PAGINAS` e `SECOES`; `SECOES.find(...).nome` sem fallback | Adicionar página em um só lugar quebra o título; `navegar('x')` renderiza `undefined` | Média | Fonte única de rotas (`{id,nome,icone,componente}`); fallback para `dashboard`; validar destino em `navegar` | T-10 (P1) | Nova rota exige edição em um único arquivo; hash inválido cai em `dashboard` sem erro |
| F06 | `SCHEMA_VERSION` sem mecanismo de migração | `src/data/config.js:4`; `src/services/storageService.js:36-39`; `src/utils/validators.js:64-65` | Versão menor é aceita sem migrar/validar | Primeira mudança de schema lê dados antigos como atuais, gerando bugs silenciosos | Média | Mapa de migrações `{1: migrar1para2}` aplicado antes de retornar; testes de migração | T-16 (P2) | Migração v1→v2 fictícia coberta por teste; versão maior que a atual continua rejeitada com mensagem |
| F07 | Semeadura só no mount e só checando `materias` | `src/services/materiaService.js:24-28`; `src/hooks/useAppData.js:19-24` | `inicializar()` só roda na criação do hook e só verifica `KEYS.materias` | `assuntos` ausente, limpeza em outra aba ou órfãos deixam estado inconsistente até recarregar | Média | `ensureSeed` por chave, chamado também no `recarregar`; tratar registros com `materiaId` inexistente | T-08 (P1) | Apagar `assuntos`/`settings` e recarregar recompõe o estado; registros órfãos exibidos com tratamento explícito |
| F08 | Duplicações de UI/lógica e falta de memoização | `Estatisticas.jsx:11-33` vs `Historico.jsx:84-109`; `PeriodFilter.jsx:14-20` vs `Estatisticas.jsx:44-50`; lookups em `Dashboard.jsx:31`, `Historico.jsx:31-32`, `Highlights.jsx:7`, `Estatisticas.jsx:90`; `Materias.jsx` | Mesma UI/regra reimplementada; cálculos em render | Divergência visual/comportamental; custo desnecessário ao crescer | Baixa/Média | Extrair `DataRangeFields`, `RegistrosTable`, helpers de lookup; memoizar agregações | T-17 (P2) | Tabela e seletores de data únicos; nenhuma reimplementação duplicada permanece |
| F09 | Componentes recebem o objeto `app` inteiro | `src/App.jsx:36` → todas as páginas | Prop drilling do estado global | Re-render total a cada mudança; acoplamento alto | Baixa | Contexto por domínio + hooks (`useRegistros`, `useMaterias`, `useSettings`) com seletores (adiado) | T-27 (P3, adiado) | Decisão registrada; se implementado, páginas não recebem mais `app` inteiro |
| F10 | `settings` lidos sem sanitização | `src/services/settingsService.js:4`; `Historico.jsx:41`; `Dashboard.jsx:13`; `Configuracoes.jsx:59-67` | `lerSettings` faz merge cru; import tem whitelist, leitura não | `itensPorPagina:"x"` gera `paginas=NaN` e lista vazia; `periodoPadrao` inválido cai em “tudo” silenciosamente | Média | Validar/normalizar settings na leitura com a mesma função do import; fallback para `DEFAULT_SETTINGS` | T-07 (P1) | Settings corrompido no storage resulta em valores padrão e Histórico pagina normalmente |
| F11 | Loop infinito de eventos entre abas | `storageService.js:15-26` (`disponivel()` grava `pmmg_tracker_teste`), `:88-96` (observer reage a qualquer chave com prefixo), `useAppData.js:14,26` | `carregar()` chama `disponivel()` que escreve; observer reage a `_teste`/`_corrompido`; `removeItem` sempre altera | Com 2+ abas: ciclo contínuo de leitura/escrita/render (CPU, disco, bateria), podendo travar | Crítica | Cachear `disponivel()`; observer com whitelist derivada de `KEYS`; ignorar `_teste` e `_corrompido`; não testar disponibilidade via escrita a cada carga | T-01 (P0) | Simulação de 2 abas não produz eventos cíclicos; contador de escritas estabiliza após uma sincronização |
| F12 | Leitura não valida esquema → crash e `NaN` | `storageService.js:28-48`; `calculations.js:11-32,48-53`; `useAppData.js:7-15` | `ler` só valida `Array.isArray`; `resumir` sem coerção; `porBanca` usa `r.banca.trim()` | Registro sem `banca` lança exceção; campos ausentes propagam `NaN` em todos os indicadores | Alta | Função de sanitização na leitura (`banca`/`observacoes` string, números finitos, `assuntoId` válido); descartar/estacionar inválidos com aviso | T-02 (P0) | Registros com campos ausentes/inválidos não derrubam páginas e não produzem `NaN`; teste cobre os casos |
| F13 | Aviso de corrupção nunca é limpo | `storageService.js:5,40-46,80`; `useAppData.js:14`; `App.jsx:31-35` | `Set avisos` só recebe `add`, nunca `clear` | Após importar backup válido/restaurar, alerta vermelho permanece até reload | Média | Expor `limparAvisos()` e chamar após escrita/import bem-sucedidos; ou derivar falhas do estado atual | T-05 (P1) | Importar backup válido remove o alerta sem recarregar a página |
| F14 | Cópia `_corrompido` gravada a cada leitura | `storageService.js:40-44`; observer `:92` | Regrava a cópia em toda leitura de chave corrompida; observer casa com `_corrompido` | Escritas/eventos desnecessários; amplifica o loop de F11 | Baixa | Gravar cópia só se não existir/conteúdo diferente; ignorar `_corrompido` no observer | T-01 (P0) | Leituras repetidas de chave corrompida geram zero novas escritas |
| F15 | `disponivel()` mascara quota cheia e escreve a cada carga | `storageService.js:15-26` | Se `setItem` falha, retorna `s.length > 0`; distingue mal bloqueio de quota | Storage cheio reportado como disponível; usuário só descobre ao salvar | Média | Distinguir “bloqueado” de “sem quota”; expor estado de quota e alertar com base em `tamanhoEmBytes` | T-06 (P1) | Quota simulada gera alerta próprio, diferente de storage bloqueado |
| F16 | Backup viola “sem datas futuras” e não valida metadados | `validators.js:75-86`; `backupService.js:19-33`; regra de data só em `validators.js:27-28` | `validarBackup` não aplica `<= hoje()`, não valida `createdAt`/`updatedAt`, não impede nomes duplicados nem limita tamanhos | Backup pode introduzir registros futuros (afetando séries/ordenação), nomes duplicados e datas inválidas (“Invalid Date”) | Alta | Aplicar `r.data <= hoje()`, timestamps ISO válidos, unicidade de nomes por matéria e `maxLength`; reutilizar regras do formulário | T-04 (P0) | Backup com `2099-01-01`, timestamp inválido ou nome duplicado é recusado com mensagem clara |
| F17 | Código específico de host (`globalThis.claude`) no export | `backupService.js:50-64` | Branch em `globalThis.claude?.use('downloads')` | Código morto/específico em produção; global homônimo intercepta backup; risco de privacidade | Média | Remover de produção ou isolar atrás de adaptador injetado e documentado; manter Blob/`<a download>` | T-11 (P1) | Nenhuma referência a `claude` no código; export funciona via Blob em dev e standalone |
| F18 | Importação síncrona de até 10 MB sem limites estruturais | `Configuracoes.jsx:42-43`; `validators.js:59-100` | Limite só por tamanho de arquivo; sem teto de itens/campos; processamento na main thread | JSON grande congela a UI (DoS local) e gera renderização pesada | Média | Tetos de quantidade de registros/matérias/assuntos e de comprimento por campo; validar antes de renderizar; Web Worker opcional (adiado) | T-12 (P1) | Backup acima dos tetos é recusado com mensagem específica; UI permanece responsiva nos limites aceitos |
| F19 | “Espaço usado” e “Última alteração” imprecisos | `storageService.js:82-86`; `Configuracoes.jsx:51,88-89` | Espaço = `length*2`; última alteração considera só `registros.updatedAt` (e só data) | Números enganosos; alterações em matérias/settings não aparecem | Baixa | Medir `Blob`/`JSON.stringify` real por chave; rastrear `updatedAt` por domínio ou renomear rótulo | T-21 (P2) | Valor exibido confere com medição real; alteração em matéria/settings reflete no rótulo (ou rótulo explicitamente restrito) |
| F20 | Regra de “matéria/assunto ativo” só existe na UI | `validators.js:29-32`; filtro em `RegistroForm.jsx:43-44` | `validarRegistro` aceita qualquer item existente, ativo ou não | Novo formulário/integração fura a regra de negócio | Média | Validar `ativa` no serviço, permitindo edição de registro que já usava o item (exceção documentada) | T-09 (P1) | Registro novo em matéria/assunto inativo é rejeitado; edição de registro legado continua possível |
| F21 | `porBanca` e `resumir` não são defensivos (sintoma de F12) | `calculations.js:11-32,48-53` | Sem coerção de tipos; dependem de dados perfeitos | Exceção (`banca.trim`) e propagação de `NaN` em indicadores | Alta | `String(r.banca ?? '')`, `Number.isFinite` com fallback 0; manter validação na borda para não mascarar dados ruins | T-02 (P0) | Funções não lançam e não retornam `NaN` com entrada parcial; testes dedicados |
| F22 | “Média por sessão” divide apenas por sessões com questões | `calculations.js:20,30`; rótulo em `Estatisticas.jsx:104` | `mediaQuestoes = questões / sessõesComQuestões` | Rótulo sugere todas as sessões; sessões “apenas estudo” são ignoradas sem explicação | Baixa | Renomear para “Média de questões por sessão com questões” ou expor as duas métricas | T-26 (P3) | Rótulo explícito e teste do valor nos dois cenários |
| F23 | Intervalos personalizados inválidos não são normalizados | `calculations.js:56-61`; `PeriodFilter.jsx:4,18` | UI mostra erro, mas cálculo segue com intervalo inválido | Gráficos vazios ou estendidos ao futuro; estado inconsistente | Média | Normalizar em `intervaloDoPeriodo` (trocar pontas ou retornar `null` e curto-circuitar); limitar `ate` a `hoje()` | T-13 (P1) | `de > ate` exibe erro e não renderiza dados; `ate` futuro é limitado a hoje |
| F24 | `intervaloAnterior` exige as duas pontas | `calculations.js:67-71`; `Highlights.jsx` | Sem comparação em “tudo” ou intervalo com uma ponta | Mensagem “Escolha um período limitado” não explica o motivo (UX, não bug) | Baixa | Mensagem específica e/ou derivar janela anterior da data mínima real | T-13 (P1) | Texto explica por que não há comparação em períodos abertos |
| F25 | Série temporal liga pontos através de lacunas | `calculations.js:91-104`; `LineChart.jsx:26` | `polyline` conecta pontos com dados, atravessando blocos sem estudo | Sugere tendência contínua onde não houve estudo | Baixa/Média | Segmentar a linha em trechos contíguos (romper em `aproveitamento === null`) ou indicar lacunas | T-26 (P3, investigação) | Linha rompe onde não há dados; decisão de produto registrada |
| F26 | Limiares de cor duplicados e hardcoded | `ui.jsx:63-66` (70/50); `Highlights.jsx:12,22` (70); `README.md:40` | Números repetidos em vários pontos | Mudar critério exige caçar valores; risco de divergência | Baixa | Constantes em `config.js` (`LIMIAR_BOM=70`, `LIMIAR_MEDIO=50`) usadas por UI e destaques | T-17 (P2) | Um único local define os limiares; UI e Highlights consomem as constantes |
| F27 | Indicadores com escopo inconsistente entre cards | `Highlights.jsx:13,24` (7 dias usa `app.registros`); `Estatisticas.jsx:37-40,149` | Mistura de `app.registros` e `filtrados`/ignora filtro global | Na mesma tela, alguns números respeitam o período e outros não | Baixa | Rotular explicitamente o escopo ou alinhar ao filtro; separar comparação de períodos | T-26 (P3, decisão) | Rótulos indicam o escopo de cada card; verificação manual documentada |
| F28 | `replaceState` impede Voltar; rota inválida sem fallback | `useRoute.js:12-18`; `App.jsx:28` | Navegação usa `history.replaceState`; sem normalização de hash; `SECOES.find(...).nome` sem fallback | Voltar/Avançar não navegam entre telas; hash inválido persistente; risco de crash no título | Média | `location.hash`/`pushState` + `popstate`; normalizar hash inválido; fallback de rota/título | T-10 (P1) | Voltar e Avançar navegam; hash inválido é normalizado para `dashboard` |
| F29 | Sem proteção para alterações não salvas | `Header.jsx`; `Sidebar.jsx`; `RegistroForm.jsx`; `Materias.jsx` | Navegação troca de tela descartando estado local | Perda silenciosa de formulário preenchido | Baixa | Confirmar ao navegar quando houver “dirty state” ou salvar rascunho | T-25 (P3) | Sair com formulário sujo pede confirmação |
| F30 | Datas inválidas em metadados exibem “Invalid Date” | `Configuracoes.jsx:89`; `formatters.js:9-10`; `dates.js:7-10` | Timestamp não validado na importação e formatação não defensiva | Exibição de data inválida | Baixa | Validar timestamps (via T-04) e tornar `formatData`/`parseISO` defensivos (mostrar “—”) | T-15 (P1) | `updatedAt` inválido exibe “—” e não “Invalid Date” |
| F31 | Mensagem de exclusão de matéria enganosa | `Materias.jsx:131-132`; `materiaService.js:56-59` | Texto promete apagar “e seus assuntos” mesmo quando o serviço recusará por haver registros | Expectativa errada; usuário não entende por que nada aconteceu | Baixa | Verificar vínculos antes e ajustar texto/ação (desabilitar exclusão com explicação) | T-15 (P1) | Texto reflete o bloqueio real; ação desabilitada quando há registros |
| F32 | Sem estado de “salvando”/proteção contra duplo clique | `RegistroForm.jsx:148-151`; `Registro.jsx:16-20` | Botão não é desabilitado durante o salvamento | Dois cliques criam dois registros | Baixa | Desabilitar durante o salvamento e reabilitar ao concluir | T-15 (P1) | Duplo clique produz exatamente um registro |
| F33 | Pequenos problemas de layout/label | `global.css:99` (`.list-row`); `Historico.jsx:87,100` | `minmax(0,1fr) auto auto` com nomes longos; cabeçalho “Aproveit.” difere de `data-label="Aproveitamento"` | Estouro em telas estreitas; inconsistência de rótulos | Baixa | Ajustar grid (quebra/min-width) e unificar rótulos | T-23 (P3) | Nome longo não estoura o card; rótulos iguais entre header e `data-label` |
| F34 | Acessibilidade de gráficos e modal | `BarChart.jsx:36`; `LineChart.jsx:32`; `ui.jsx:68-84` | Tooltips só por ponteiro; `<dialog>` sem focus trap explícito; pontos não navegáveis por teclado | Barreira para teclado e leitores de tela | Baixa/Média | Tooltip por foco/teclado, `aria` adequado e focus trap no modal | T-23 (P3) | Pontos focáveis exibem valor; Tab permanece dentro do dialog aberto |
| F35 | Alerta de storage bloqueado não bloqueia ações | `App.jsx:30` | Apenas avisa; formulários seguem ativos | Erros de escrita só aparecem ao salvar | Baixa | Desabilitar escrita/orientar o usuário quando indisponível | T-24 (P3) | Com storage bloqueado, ações de escrita ficam desabilitadas com explicação |
| F36 | Dados sensíveis em texto puro + ausência de CSP | `storageService.js`; `index.html` | LocalStorage sem proteção; sem CSP/headers | Qualquer script de mesma origem/extensão pode ler e exportar dados; dados permanecem em máquina compartilhada | Média (contextual) | CSP restritiva (`default-src 'self'`), aviso de privacidade e opção “apagar todos os dados” | T-20 (P2, investigação p/ file://) | CSP aplicada em produção sem quebrar build standalone; aviso de privacidade publicado |
| F37 | Backup como principal entrada não confiável | `validators.js`; `backupService.js`; `Configuracoes.jsx` | Validação incompleta (ver F16/F18) | Risco de integridade e DoS local | Alta (via F16/F18) | Reforçar validação e limites na importação | T-04 / T-12 (P0/P1) | Backups maliciosos/fora de limites são recusados sem afetar os dados atuais |
| F38 | Reparsing integral + rerender global + agregações repetidas | `useAppData.js`; `Materias.jsx:48,85,110`; `Historico.jsx:59`; `Estatisticas.jsx:91-96` | Sem índices/`Map` e sem `useMemo`; `app.registros.some` por assunto (O(A×R)) | Degradação com volume de dados | Média | Indexar registros por matéria/assunto uma vez; memoizar agregações | T-14 (P1) | Agregações não recalculam sem mudança de dados; operações deixam de ser O(A×R) repetido |
| F39 | Granularidade “dia” sobre anos gera milhares de nós | `Estatisticas.jsx:109-110`; `serieTemporal`; `LineChart.jsx:27,29-32` | Um ponto por dia e 2 elementos SVG por ponto | Anos de dados → milhares de nós; render lento | Média | Limitar pontos (~180) e agregar automaticamente; desabilitar granularidade fina em intervalos longos | T-19 (P2) | Intervalo de 3 anos gera no máximo ~180 pontos |
| F40 | Spread em `Math.max` | `BarChart.jsx:10`; `HBars.jsx:22` | `Math.max(...array)` | Pode estourar o limite de argumentos em arrays grandes | Baixa | Substituir por `reduce` | T-19 (P2) | Sem spread em `Math.max`; teste com array grande |
| F41 | Múltiplas leituras por salvamento | `registroService.js:8-11` | Lê matérias+assuntos para validar, lê registros para gravar, e `recarregar` lê tudo de novo | I/O e parsing redundantes | Baixa | Cachear/derivar dados já carregados | T-14 (P1) | Uma gravação faz no máximo uma leitura por chave (verificado) |
| F42 | Sem testes de UI/storage/router | `tests/regras.test.js` | Cobertura restrita a regras/serviços | Regressões em loop de storage, navegação, formulários e importação passam despercebidas | Média | Vitest + Testing Library; teste de storage com “duas abas”; Playwright opcional | T-18 (P2) | Loop de F11 e fluxo salvar→dashboard cobertos por teste automatizado |
| F43 | Duplicações estruturais (consolidação) | F05/F08/F26/F44 | — (agregado de achados já listados) | Manutenção dificultada | Baixa | Consolidar via T-01 (F44), T-10 (F05) e T-17 (F08/F26) | T-01/T-10/T-17 | Duplicações eliminadas e cobertas pelos testes das tarefas correspondentes |
| F44 | Prefixo de chave hardcoded no observer | `storageService.js:92` | Literal `'pmmg_tracker_'` em vez de derivar de `KEYS`; sem tratamento de `null` (clear) | Renomear chaves quebra a sincronização entre abas silenciosamente | Baixa | `Object.values(KEYS).some(...)` + tratar `e.key === null` | T-01 (P0) | Renomear uma chave mantém a sincronização (teste); `clear` tratado |
| F45 | Documentação e artefato (consolidação) | `README.md`; `dist-standalone/`; ausência de `LICENSE`/`CHANGELOG` | Ver F01; falta aviso de privacidade e histórico de versões | Onboarding e evolução dificultados | Baixa | Corrigir README; adicionar `LICENSE`/aviso e `CHANGELOG`; documentar geração do artefato | T-22 (P3) | README sem links mortos; `CHANGELOG` e aviso de privacidade presentes |

> **Nota de rastreabilidade:** F43 e F45 são consolidações explícitas do relatório (não defeitos independentes). F21 é sintoma de F12; F30 depende de F16; F37 depende de F16/F18. Esses vínculos estão preservados sem eliminar os identificadores originais.

---

## 4. FASES E TAREFAS DE IMPLEMENTAÇÃO

> Cada tarefa lista os 9 campos exigidos: (1) o que fazer, (2) por que, (3) achados resolvidos, (4) arquivos prováveis, (5) funcionalidades afetadas, (6) riscos, (7) como testar, (8) critério de aceitação, (9) dependências.

### P0 — Críticos e integridade dos dados

#### T-01 — Sincronização entre abas segura e sem loop (F11, F14, F44)
1. **O que fazer:** (a) calcular `disponivel()` **uma única vez** (cache em módulo) e nunca chamá-lo dentro do ciclo de carga; (b) no observer, reagir apenas a `Object.values(KEYS)` e tratar `event.key === null` (clear); (c) ignorar explicitamente `pmmg_tracker_teste` e sufixo `_corrompido`; (d) gravar a cópia `_corrompido` apenas se ainda não existir ou se o conteúdo mudou.
2. **Por que:** hoje `carregar()` chama `disponivel()`, que escreve/remove `pmmg_tracker_teste`; o observer reage a qualquer chave com prefixo `pmmg_tracker_`, criando um ciclo entre abas que consome CPU/disco e pode travar o app.
3. **Resolve:** F11 (crítica), F14 (parte de storage) e F44 (prefixo hardcoded); base da consolidação F43.
4. **Arquivos prováveis:** `src/services/storageService.js` (`disponivel`, `ler`, `observar`), `src/hooks/useAppData.js` (ordem de chamada), `tests/regras.test.js` ou novo `tests/storage.test.js`.
5. **Afeta:** carregamento inicial, sincronização entre abas, avisos de corrupção, importação.
6. **Riscos:** cachear indisponibilidade pode deixar de detectar mudança de permissão em runtime (aceitável: revalidar apenas em ação explícita de escrita); esquecer de tratar `clear` deixa estado velho.
7. **Como testar:** teste unitário com storage em memória simulando duas “abas” (escrita na aba A dispara evento na B) e contador de escritas; executar `npm test`; abrir app em duas abas e alternar registros por 1 minuto.
8. **Aceite:** após uma sincronização, nenhum novo evento é emitido; contador de `setItem` estabiliza; renomear uma chave em `KEYS` mantém a sincronização; teste automatizado cobre o cenário.
9. **Depende de:** nenhuma.

#### T-02 — Sanitização na leitura e cálculos defensivos (F12, F21)
1. **O que fazer:** criar `normalizarRegistrosLidos()` (ou equivalente) aplicada em `storageService.ler`/`registroService.listar`, coagindo `banca` e `observacoes` para string, `totalQuestoes`/`acertos`/`tempoEstudo` para números finitos, validando `assuntoId`/`materiaId` e datas; tornar `resumir` tolerante (`Number.isFinite` com fallback 0) e `porBanca` usar `String(r.banca ?? '')`.
2. **Por que:** a leitura só valida `Array.isArray`; confirmei que registro sem `banca` faz `porBanca` lançar exceção e campos ausentes propagam `NaN` para todos os indicadores, derrubando Histórico e Estatísticas.
3. **Resolve:** F12 (alta) e F21 (alta, sintoma de F12).
4. **Arquivos prováveis:** `src/utils/validators.js` (novo normalizador de leitura), `src/utils/calculations.js`, `src/services/storageService.js`/`registroService.js`, testes.
5. **Afeta:** Dashboard, Histórico, Estatísticas, exportação de backup.
6. **Riscos:** sanitização agressiva pode mascarar dados realmente ruins — decidir entre descartar, corrigir ou sinalizar (recomendado: corrigir o que é seguro e sinalizar o resto); não alterar dados em memória de forma destrutiva sem aviso.
7. **Como testar:** testes com registros parciais (`sem banca`, `acertos:"5"`, `totalQuestoes:null`, `assuntoId` inexistente); renderizar as três páginas com dados legados.
8. **Aceite:** nenhuma exceção e nenhum `NaN` visível nos cenários de teste; registros inválidos tratados de forma explícita.
9. **Depende de:** T-01 (evita ruído de eventos durante os testes de storage).

#### T-03 — Error Boundary global com recuperação (F03)
1. **O que fazer:** implementar `ErrorBoundary` (classe ou wrapper) no topo da árvore, com fallback acessível contendo: mensagem, botão “Recarregar”, botão “Abrir Configurações” (navegação por hash) e opção de importar/restaurar backup; opcionalmente boundary por página para isolar falhas.
2. **Por que:** sem boundary, qualquer exceção de render (inclusive de dado importado) gera tela branca e bloqueia o acesso à própria recuperação.
3. **Resolve:** F03 (alta).
4. **Arquivos prováveis:** `src/App.jsx`, `src/main.jsx`, novo `src/components/common/ErrorBoundary.jsx`, `src/styles/global.css`.
5. **Afeta:** todas as páginas; fluxo de recuperação.
6. **Riscos:** boundary mal posicionado pode capturar erros esperados de formulário (não deve); garantir que o fallback não dependa de estado quebrado.
7. **Como testar:** injetar exceção temporária em uma página (ambiente de teste) e verificar fallback; testar navegação para Configurações a partir do fallback; teste automatizado com Testing Library.
8. **Aceite:** exceção de render exibe fallback e permite recarregar ou acessar Configurações sem tela branca.
9. **Depende de:** nenhuma (pode rodar antes de T-02, mas recomenda-se depois para cobrir o cenário real).

#### T-04 — Validação forte da importação de backup (F16, F37)
1. **O que fazer:** em `validarBackup`, aplicar `r.data <= hoje()`; validar `createdAt`/`updatedAt` como ISO válidos; garantir unicidade de nomes de matérias/assuntos (normalizados); aplicar `maxLength` a textos; validar consistência referencial e formato de IDs; reutilizar as mesmas regras do formulário (extrair função compartilhada).
2. **Por que:** confirmei que um backup com `2099-01-01` é aceito; a documentação promete recusar datas futuras. Também passam nomes duplicados e timestamps inválidos, afetando ordenação, séries e exibição.
3. **Resolve:** F16 (alta) e F37 (alta, entrada não confiável).
4. **Arquivos prováveis:** `src/utils/validators.js`, `src/services/backupService.js`, `src/pages/Configuracoes/Configuracoes.jsx` (mensagem de erro), testes.
5. **Afeta:** importação/restauração de backup, dados exibidos em todas as telas.
6. **Riscos:** backups legítimos antigos podem ter timestamps vazios — definir política de compatibilidade (aceitar vazio? preencher?); não quebrar o backup gerado pelo próprio app.
7. **Como testar:** tabela de casos (data futura, timestamp inválido, nome duplicado, texto acima do limite, referência inexistente, backup válido); executar `npm test`; importar arquivos manualmente.
8. **Aceite:** todos os casos inválidos são recusados com mensagem clara e sem alterar os dados atuais; backup válido continua importando.
9. **Depende de:** T-02 (normalizador compartilhado).

---

### P1 — Estabilidade, regras de negócio e funcionamento

#### T-05 — Limpeza dos avisos de corrupção (F13)
1. **O que fazer:** expor `limparAvisos()` no `storageService` e chamá-la após gravações/importações/restaurações bem-sucedidas; alternativamente, derivar as falhas do estado atual em vez de um `Set` acumulativo.
2. **Por que:** o `Set avisos` só recebe `add`; após corrigir o dado por importação, o alerta vermelho permanece até recarregar, sugerindo que a recuperação falhou.
3. **Resolve:** F13.
4. **Arquivos prováveis:** `src/services/storageService.js`, `src/services/backupService.js`, `src/hooks/useAppData.js`, `src/App.jsx`.
5. **Afeta:** alertas globais, importação, restauração.
6. **Riscos:** limpar cedo demais pode esconder corrupção real — limpar somente após operação que reescreveu a chave com sucesso.
7. **Como testar:** corromper uma chave, verificar alerta, importar backup válido, verificar que o alerta some sem reload.
8. **Aceite:** alerta desaparece após recuperação bem-sucedida; permanece se a falha persistir.
9. **Depende de:** T-01.

#### T-06 — Distinguir storage bloqueado de quota cheia (F15)
1. **O que fazer:** refatorar `disponivel()` para retornar estado tipado (`ok | bloqueado | sem-quota`), usando um teste de escrita isolado com tratamento de exceção por nome/código; alertar proativamente quando `tamanhoEmBytes` estiver próximo do limite conhecido.
2. **Por que:** se `setItem` falha, o código retorna `s.length > 0`; storage cheio é reportado como disponível e o usuário só descobre no erro de gravação.
3. **Resolve:** F15.
4. **Arquivos prováveis:** `src/services/storageService.js`, `src/hooks/useAppData.js`, `src/App.jsx`, `src/pages/Configuracoes/Configuracoes.jsx`.
5. **Afeta:** avisos globais, gravação de registros, tela de configurações.
6. **Riscos:** detecção de quota varia por navegador; não bloquear o app por falso positivo — tratar como aviso, não como bloqueio absoluto.
7. **Como testar:** simular `setItem` que lança `QuotaExceededError` e outro que lança `SecurityError`; verificar mensagens distintas.
8. **Aceite:** quota cheia e bloqueio produzem avisos diferentes e acionáveis.
9. **Depende de:** T-01.

#### T-07 — Sanitização de settings na leitura (F10)
1. **O que fazer:** extrair `normalizarSettings()` compartilhado entre importação e leitura; aplicar em `settingsService.lerSettings` com fallback para `DEFAULT_SETTINGS`; validar `periodoPadrao` e `itensPorPagina` contra listas permitidas.
2. **Por que:** a leitura faz merge cru; `itensPorPagina:"x"` gera `paginas = NaN` e lista vazia no Histórico, e `periodoPadrao` inválido cai silenciosamente em “tudo”.
3. **Resolve:** F10.
4. **Arquivos prováveis:** `src/services/settingsService.js`, `src/utils/validators.js`, `src/pages/Historico/Historico.jsx`, `src/pages/Configuracoes/Configuracoes.jsx`, testes.
5. **Afeta:** paginação, filtro padrão, tela de configurações.
6. **Riscos:** value “custom” legítimo (se existir) ser descartado — preservar valores válidos.
7. **Como testar:** injetar settings inválidos no storage e abrir Histórico/Dashboard; teste unitário de `normalizarSettings`.
8. **Aceite:** settings inválidos resultam em defaults; paginação funciona.
9. **Depende de:** T-02 (helpers de validação).

#### T-08 — Semeadura por chave e tratamento de órfãos (F07)
1. **O que fazer:** separar a inicialização em `ensureSeed` por chave (`materias`, `assuntos`, `settings`), executada no mount e quando a lista relevante estiver vazia no `recarregar`; ao carregar registros, tratar `materiaId`/`assuntoId` inexistentes com rótulo explícito e opção de correção/exclusão.
2. **Por que:** `inicializar()` só roda no mount e só verifica `KEYS.materias`; se `assuntos` faltar ou outra aba limpar o storage, o app fica inconsistente até reload.
3. **Resolve:** F07.
4. **Arquivos prováveis:** `src/services/materiaService.js`, `src/hooks/useAppData.js`, `src/pages/Materias/Materias.jsx`, `src/pages/Historico/Historico.jsx`.
5. **Afeta:** primeiro uso, sincronização entre abas, listagens.
6. **Riscos:** re-semear após o usuário excluir tudo intencionalmente pode surpreender — usar flag/estado para não recriar dados apagados de propósito.
7. **Como testar:** apagar `assuntos`/`settings` via devtools e recarregar; criar registro com `materiaId` inexistente e verificar tratamento.
8. **Aceite:** estado é recomposto sem órfãos silenciosos; órfãos existentes são visíveis e tratáveis.
9. **Depende de:** T-02.

#### T-09 — Regra de “ativo” na camada de serviço (F20)
1. **O que fazer:** em `validarRegistro`, rejeitar matéria/assunto com `ativa === false` para **novos** registros, permitindo atualização de registro que já referenciava o item (exceção documentada e testada).
2. **Por que:** o formulário esconde inativos, mas o serviço aceita qualquer item existente; a regra é apenas visual.
3. **Resolve:** F20.
4. **Arquivos prováveis:** `src/utils/validators.js`, `src/services/registroService.js`, `src/components/forms/RegistroForm.jsx`, testes.
5. **Afeta:** criação/edição de registros, futuras integrações.
6. **Riscos:** bloquear edição de registros antigos — a exceção de edição deve ser explicitamente testada.
7. **Como testar:** criar registro em matéria desativada (deve falhar); editar registro legado (deve passar); testes unitários.
8. **Aceite:** novo registro em item inativo é recusado; edição legada segue funcionando.
9. **Depende de:** T-02.

#### T-10 — Rotas: fonte única, histórico do navegador e fallback (F05, F28)
1. **O que fazer:** criar `src/data/rotas.jsx` (ou similar) com `{id, nome, icone, componente}`; `App` e `Sidebar` consomem essa fonte; `useRoute` usa `location.hash`/`pushState` + `popstate` para permitir Voltar/Avançar e normaliza hash inválido para `dashboard`; `navegar` ignora destinos inexistentes.
2. **Por que:** rotas duplicadas quebram ao adicionar página; `replaceState` impede Voltar; hash inválido permanece e pode quebrar o título.
3. **Resolve:** F05 e F28.
4. **Arquivos prováveis:** `src/App.jsx`, `src/components/layout/Sidebar.jsx`, `src/hooks/useRoute.js`, novo `src/data/rotas.jsx`.
5. **Afeta:** navegação inteira, deep-linking, título do header.
6. **Riscos:** `popstate`/`hashchange` duplicando navegação; garantir uma única fonte de verdade e testar em `file://`.
7. **Como testar:** navegar por todas as páginas, usar Voltar/Avançar, abrir URLs com hash inválido, rodar build standalone.
8. **Aceite:** uma rota é definida em um único lugar; Voltar/Avançar funcionam; hash inválido cai em `dashboard`.
9. **Depende de:** T-03 (fallback de erro confiável).

#### T-11 — Remover o branch `globalThis.claude` da exportação (F17)
1. **O que fazer:** remover o caminho que usa `globalThis.claude?.use('downloads')` e manter apenas Blob + `<a download>`; se for necessário preservar a integração, isolá-la em um adaptador injetado, fora do código de produção e documentado.
2. **Por que:** é código específico de host em produção; qualquer global homônimo intercepta o backup e há implicação de privacidade.
3. **Resolve:** F17.
4. **Arquivos prováveis:** `src/services/backupService.js`, testes.
5. **Afeta:** exportação de backup.
6. **Riscos:** quebrar um fluxo usado no ambiente do autor — comunicar e oferecer alternativa (download normal).
7. **Como testar:** exportar em `localhost` e no standalone `file://`; verificar conteúdo do arquivo e nome.
8. **Aceite:** nenhuma referência a `claude`; exportação funciona nos dois ambientes.
9. **Depende de:** nenhuma.

#### T-12 — Limites estruturais na importação (F18)
1. **O que fazer:** definir tetos em `config.js` (ex.: máximo de registros, matérias, assuntos e comprimento por campo); validar em `validarBackup` antes de qualquer renderização; mensagens específicas por violação. Web Worker fica como evolução opcional documentada.
2. **Por que:** o limite atual é só de 10 MB por arquivo; JSON grande congela a main thread e gera renderização pesada (DoS local).
3. **Resolve:** F18 (complementa F37).
4. **Arquivos prováveis:** `src/data/config.js`, `src/utils/validators.js`, `src/services/backupService.js`, `src/pages/Configuracoes/Configuracoes.jsx`.
5. **Afeta:** importação de backup, responsividade da UI.
6. **Riscos:** limites muito baixos rejeitarem backups legítimos de usuários avançados — documentar valores e permitir ajuste.
7. **Como testar:** backups sintéticos nos limites e acima deles (nº de itens e tamanho de campo); medir responsividade.
8. **Aceite:** violações são recusadas com mensagem clara; arquivos nos limites importam sem travar.
9. **Depende de:** T-04.

#### T-13 — Normalização de intervalos e mensagem de período aberto (F23, F24)
1. **O que fazer:** em `intervaloDoPeriodo`, normalizar `de > ate` (trocar pontas) ou retornar `null` com curto-circuito nas páginas; limitar `ate` a `hoje()`; em `intervaloAnterior`, mensagem específica quando não há comparação (período “tudo” ou aberto) e/ou derivar janela da data mínima real.
2. **Por que:** a UI mostra erro para intervalo inválido, mas o cálculo segue usando-o, gerando resultados vazios/estendidos; a mensagem atual não explica períodos abertos.
3. **Resolve:** F23 e F24.
4. **Arquivos prováveis:** `src/utils/calculations.js`, `src/components/common/PeriodFilter.jsx`, `src/components/dashboard/Highlights.jsx`, `src/pages/Estatisticas/Estatisticas.jsx`, testes.
5. **Afeta:** filtros de período, gráficos, comparação de períodos.
6. **Riscos:** mudar semântica de intervalo personalizado pode alterar resultados já vistos — documentar a regra.
7. **Como testar:** casos `de > ate`, `ate` futuro, “tudo”, intervalo de uma ponta; testes unitários de `intervaloDoPeriodo`/`intervaloAnterior`.
8. **Aceite:** intervalos inválidos não renderizam dados e exibem erro; períodos abertos têm mensagem correta.
9. **Depende de:** T-02.

#### T-14 — Desempenho: índices, memoização e leituras únicas (F38, F41; mitiga F04)
1. **O que fazer:** construir índices (`Map`) de matérias/assuntos e de registros por matéria/assunto uma vez por carga; usar `useMemo` nas agregações de Dashboard/Estatísticas/Matérias/Histórico; eliminar `app.registros.some` por assunto; reaproveitar dados já lidos em `registroService` (evitar releituras no mesmo salvamento).
2. **Por que:** reparsing integral, re-render global e agregações O(A×R) repetidas degradam com volume; cada gravação faz múltiplas leituras.
3. **Resolve:** F38 e F41; mitiga F04 (sem a refatoração ampla adiada em T-27).
4. **Arquivos prováveis:** `src/hooks/useAppData.js`, `src/utils/calculations.js`, `src/services/registroService.js`, `src/pages/Materias/Materias.jsx`, `src/pages/Historico/Historico.jsx`, `src/pages/Estatisticas/Estatisticas.jsx`, `src/pages/Dashboard/Dashboard.jsx`.
5. **Afeta:** todas as listagens e indicadores.
6. **Riscos:** memoização com dependências erradas esconde atualizações — testar cada fluxo de escrita; índices devem ser reconstruídos quando os dados mudam.
7. **Como testar:** testes de cálculo; fluxo manual criar/editar/excluir em cada página; medir com ~5.000 registros gerados em script de teste (fora do app).
8. **Aceite:** agregações não recalculam sem mudança de dados; criação de registro reflete imediatamente em todas as telas; leituras por gravação reduzidas.
9. **Depende de:** T-01, T-02.

#### T-15 — Robustez operacional: datas, exclusão e duplo envio (F30, F31, F32)
1. **O que fazer:** (a) `formatData`/`parseISO` defensivos, exibindo “—” para timestamps inválidos (apoiado por T-04); (b) em `Materias`, verificar vínculos antes de oferecer exclusão e ajustar texto/ação (desabilitar com explicação); (c) desabilitar o botão de salvar enquanto a gravação estiver em andamento, com estado “salvando”.
2. **Por que:** timestamps inválidos exibem “Invalid Date”; a mensagem de exclusão promete apagar assuntos mesmo quando o serviço recusa; duplo clique cria dois registros.
3. **Resolve:** F30, F31 e F32.
4. **Arquivos prováveis:** `src/utils/formatters.js`, `src/utils/dates.js`, `src/pages/Configuracoes/Configuracoes.jsx`, `src/pages/Materias/Materias.jsx`, `src/components/forms/RegistroForm.jsx`, `src/pages/Registro/Registro.jsx`.
5. **Afeta:** exibição de datas, exclusão de matéria, criação de registros.
6. **Riscos:** estado “salvando” preso em caso de erro — usar `finally` para reabilitar; texto de exclusão deve refletir também o caso de assuntos órfãos.
7. **Como testar:** importar timestamp inválido e abrir Configurações; tentar excluir matéria com registros; duplo clique no salvar.
8. **Aceite:** datas inválidas mostram “—”; exclusão bloqueada é explicada; duplo clique gera um registro.
9. **Depende de:** T-04 (validação de timestamps) e T-09 (regras de vínculo).

---

### P2 — Arquitetura, manutenção, testes, desempenho e segurança

#### T-16 — Mecanismo de migração de schema (F06)
1. **O que fazer:** implementar mapa de migrações em `storageService` (ex.: `MIGRACOES = {1: migrar1para2}`), aplicado após o parse e antes de retornar, com atualização da versão gravada; versões maiores que `SCHEMA_VERSION` continuam rejeitadas com mensagem clara.
2. **Por que:** hoje versões menores são aceitas sem migração; a primeira mudança de estrutura lerá dados antigos como se fossem atuais.
3. **Resolve:** F06.
4. **Arquivos prováveis:** `src/services/storageService.js`, `src/data/config.js`, `src/utils/validators.js`, testes.
5. **Afeta:** leitura de todos os dados persistidos.
6. **Riscos:** migração destrutiva sem backup — gravar cópia de segurança antes de migrar (reutilizar padrão `_corrompido`/backup interno).
7. **Como testar:** teste com envelope v1 e transformação fictícia para v2; verificar versão final e preservação de dados.
8. **Aceite:** migração testada e idempotente; versão futura rejeitada; nenhum dado perdido.
9. **Depende de:** T-01, T-02.

#### T-17 — Consolidação de duplicações de UI e limiares (F08, F26)
1. **O que fazer:** extrair `RegistrosTable` (Histórico/Estatísticas), `DataRangeFields` (PeriodFilter/Estatísticas), helpers de lookup (`mapaPorId`) e constantes de limiar em `config.js` (`LIMIAR_BOM`, `LIMIAR_MEDIO`), consumidas por `ui.jsx` e `Highlights.jsx`.
2. **Por que:** a mesma UI/regra é reimplementada; mudar o critério exige caçar números e há risco de divergência visual.
3. **Resolve:** F08 e F26 (parte da consolidação F43).
4. **Arquivos prováveis:** `src/components/common/ui.jsx`, `src/components/common/PeriodFilter.jsx`, novo componente de tabela, `src/pages/Historico/Historico.jsx`, `src/pages/Estatisticas/Estatisticas.jsx`, `src/components/dashboard/Highlights.jsx`, `src/data/config.js`, `README.md`.
5. **Afeta:** tabelas, filtros de data e cores de desempenho.
6. **Riscos:** regressão visual em tabelas responsivas — comparar antes/depois em 3 larguras.
7. **Como testar:** inspeção visual das duas telas; testes de que os limiares vêm da constante (alterar valor de teste e observar cor).
8. **Aceite:** tabela e seletores únicos; um único local define 70/50.
9. **Depende de:** T-14 (índices/memoização).

#### T-18 — Infraestrutura de qualidade: testes, lint, CI, engines (F42, F02)
1. **O que fazer:** adicionar `engines.node >= 20.19`; configurar ESLint + Prettier (ou Biome) com scripts; criar workflow de CI executando `npm ci`, `npm test` e `npm run build`; adicionar Vitest + Testing Library e testes de storage (duas abas), navegação e fluxo salvar→dashboard; derivar versão de fonte única (ex.: `package.json` importado). TypeScript integral permanece adiado; opcional JSDoc + `checkJs`.
2. **Por que:** não há verificação estática, CI ou testes de UI; o loop de storage e a navegação não têm cobertura.
3. **Resolve:** F42 e F02 (a parte de TypeScript fica registrada como adiada).
4. **Arquivos prováveis:** `package.json`, `package-lock.json`, `eslint.config.*`, `.prettierrc`, `.github/workflows/*.yml`, `vitest.config.js`, `tests/*`, `src/data/config.js`.
5. **Afeta:** processo de desenvolvimento (não o runtime do app).
6. **Riscos:** lint com muitas regras pode gerar ruído — adotar configuração enxuta e corrigir incrementalmente; CI sem cache pode ficar lento.
7. **Como testar:** rodar lint/format/test/build localmente e no CI; confirmar que um erro de lint falha o pipeline.
8. **Aceite:** CI verde com test+build; `npm run lint` e `format:check` funcionam; loop de F11 e fluxo crítico cobertos.
9. **Depende de:** T-01, T-03, T-10 (para os testes de storage/router).

#### T-19 — Limite de pontos e segurança numérica nos gráficos (F39, F40)
1. **O que fazer:** limitar a série a ~180 pontos com agregação automática e desabilitar granularidade “dia” em intervalos longos; substituir `Math.max(...array)` por `reduce` em `BarChart` e `HBars`.
2. **Por que:** anos de dados com granularidade diária geram milhares de nós SVG; spread em `Math.max` pode estourar o limite de argumentos.
3. **Resolve:** F39 e F40.
4. **Arquivos prováveis:** `src/utils/calculations.js`, `src/pages/Estatisticas/Estatisticas.jsx`, `src/components/charts/LineChart.jsx`, `src/components/charts/BarChart.jsx`, `src/components/charts/HBars.jsx`.
5. **Afeta:** gráficos de estatísticas e dashboard.
6. **Riscos:** agregação alterar a leitura visual — rotular o agrupamento aplicado.
7. **Como testar:** intervalo de 3 anos com dados diários; array grande em teste unitário de `Math.max` substituto.
8. **Aceite:** ≤180 pontos renderizados; nenhum uso de spread em `Math.max`.
9. **Depende de:** T-14.

#### T-20 — Segurança de hospedagem e privacidade (F36)
1. **O que fazer:** definir CSP restritiva para a versão servida (`default-src 'self'`; avaliar `'unsafe-inline'` apenas se inevitável); documentar que o build `file://` tem limitações de CSP; publicar aviso de privacidade e oferecer “apagar todos os dados” com confirmação.
2. **Por que:** dados ficam em texto puro no LocalStorage e não há CSP; qualquer script de mesma origem/extensão pode lê-los.
3. **Resolve:** F36 (investigação para o caso `file://`).
4. **Arquivos prováveis:** `index.html`, `vite.config.js` (headers/plugin), `src/pages/Configuracoes/Configuracoes.jsx`, `README.md`.
5. **Afeta:** hospedagem web, configurações, privacidade.
6. **Riscos:** CSP quebrar o build standalone (inline script/CSS) — testar ambos os modos; não prometer segurança que o `file://` não oferece.
7. **Como testar:** abrir dev/produção e standalone; verificar console sem violações de CSP; testar “apagar todos os dados”.
8. **Aceite:** CSP aplicada sem quebrar os dois modos; aviso publicado; ação de apagar dados funciona com confirmação.
9. **Depende de:** T-22 (documentação) para publicar o aviso.

#### T-21 — Métricas reais de armazenamento e última alteração (F19)
1. **O que fazer:** medir cada chave com `JSON.stringify`/`Blob` (incluindo envelope); rastrear `updatedAt` por domínio ou renomear o rótulo para “Última alteração em registros”; exibir data e hora quando disponíveis.
2. **Por que:** `length*2` é aproximação e “última alteração” ignora matérias/settings.
3. **Resolve:** F19.
4. **Arquivos prováveis:** `src/services/storageService.js`, `src/pages/Configuracoes/Configuracoes.jsx`.
5. **Afeta:** tela de configurações.
6. **Riscos:** custo de serializar tudo ao abrir Configurações — calcular sob demanda.
7. **Como testar:** comparar valor exibido com `Blob` real no devtools; alterar matéria e verificar rótulo.
8. **Aceite:** métricas conferem com a medição real; rótulo não induz a erro.
9. **Depende de:** T-06.

---

### P3 — Interface, acessibilidade, documentação e refinamentos

#### T-22 — Documentação, artefato e versionamento (F01, F45)
1. **O que fazer:** corrigir o README (remover referência a `pmmg-tracker.md` ou incluir o documento; refletir que o Vite é usado; documentar Node 20.19+ e geração do standalone); documentar o processo de geração de `dist-standalone/` (release/CI, não fonte de verdade); adicionar `LICENSE`, aviso de privacidade e `CHANGELOG`.
2. **Por que:** há artefato gerado versionado (incluindo `pmmg_tracker_teste` e `claude` no bundle) e documentação que contradiz o repositório.
3. **Resolve:** F01 e F45.
4. **Arquivos prováveis:** `README.md`, `.gitignore`, `scripts/build-standalone.mjs`, novos `LICENSE`/`CHANGELOG.md`.
5. **Afeta:** onboarding, releases, distribuição.
6. **Riscos:** remover o artefato do versionamento pode quebrar o hábito de distribuição — documentar claramente o novo fluxo.
7. **Como testar:** seguir o README do zero (install/dev/test/standalone); verificar links.
8. **Aceite:** README sem referências quebradas; geração do artefato reproduzível e documentada; `CHANGELOG` presente.
9. **Depende de:** T-11 (remove `claude` do bundle) e T-18 (CI).

#### T-23 — Ajustes de layout e acessibilidade (F33, F34)
1. **O que fazer:** ajustar `.list-row` para nomes longos (quebra/`min-width`); unificar rótulos “Aproveit.”/“Aproveitamento”; tornar tooltips acessíveis por foco/teclado com `aria`; implementar focus trap no `<dialog>` (ou usar `<dialog>` com `showModal` + tratamento de `Tab`).
2. **Por que:** estouro em telas estreitas, inconsistência de rótulos e barreiras de teclado/leitor de tela.
3. **Resolve:** F33 e F34.
4. **Arquivos prováveis:** `src/styles/global.css`, `src/pages/Historico/Historico.jsx`, `src/components/charts/BarChart.jsx`, `src/components/charts/LineChart.jsx`, `src/components/common/ui.jsx`.
5. **Afeta:** tabelas responsivas, gráficos e modais.
6. **Riscos:** focus trap mal implementado prende o foco — testar ESC e clique fora; tooltips não devem obstruir o gráfico.
7. **Como testar:** navegação apenas por teclado; leitor de tela (NVDA/VoiceOver) no modal e nos gráficos; larguras 320/375/700 px.
8. **Aceite:** nomes longos não estouram; rótulos consistentes; gráficos e modal operáveis por teclado.
9. **Depende de:** T-17.

#### T-24 — Escrita desabilitada quando o storage não está disponível (F35)
1. **O que fazer:** propagar o estado de armazenamento (de T-06) para as ações de escrita; desabilitar botões de salvar/excluir/importar com explicação e link para Configurações/backup.
2. **Por que:** hoje há apenas aviso; o usuário descobre a falha ao salvar.
3. **Resolve:** F35.
4. **Arquivos prováveis:** `src/App.jsx`, `src/hooks/useAppData.js`, `src/components/forms/RegistroForm.jsx`, `src/pages/Materias/Materias.jsx`, `src/pages/Configuracoes/Configuracoes.jsx`.
5. **Afeta:** todas as operações de escrita.
6. **Riscos:** bloquear demais em falso positivo — permitir leitura sempre e escrita apenas quando confirmadamente indisponível.
7. **Como testar:** simular storage bloqueado e verificar botões/mensagens; verificar que a leitura continua.
8. **Aceite:** ações de escrita desabilitadas com explicação; leitura preservada.
9. **Depende de:** T-06.

#### T-25 — Confirmação de saída com formulário não salvo (F29)
1. **O que fazer:** rastrear “dirty state” nos formulários e pedir confirmação antes de navegar (hash change) ou salvar rascunho local.
2. **Por que:** a navegação descarta silenciosamente o formulário preenchido.
3. **Resolve:** F29.
4. **Arquivos prováveis:** `src/components/forms/RegistroForm.jsx`, `src/pages/Materias/Materias.jsx`, `src/hooks/useRoute.js`, `src/components/layout/Sidebar.jsx`/`Header.jsx`.
5. **Afeta:** navegação e preenchimento de formulários.
6. **Riscos:** confirmação excessiva irrita — só perguntar quando houver alterações reais.
7. **Como testar:** preencher formulário, navegar, cancelar/confirmar; verificar que formulário limpo não pergunta.
8. **Aceite:** saída com dados não salvos pede confirmação; formulário limpo navega direto.
9. **Depende de:** T-10.

#### T-26 — Consistência estatística: rótulos, lacunas e escopo (F22, F25, F27 — inclui investigação)
1. **O que fazer:** (a) renomear/explicitar “média por sessão com questões” ou exibir as duas métricas; (b) segmentar a linha temporal em trechos contíguos, rompendo em `aproveitamento === null` (decisão de produto a validar); (c) rotular explicitamente o escopo de cada card (período filtrado × últimos 7 dias × comparação global) ou alinhar todos ao filtro.
2. **Por que:** rótulo ambíguo, linha que sugere tendência inexistente e números com escopos diferentes na mesma tela.
3. **Resolve:** F22, F25 (investigação) e F27 (decisão de produto).
4. **Arquivos prováveis:** `src/utils/calculations.js`, `src/components/charts/LineChart.jsx`, `src/components/dashboard/Highlights.jsx`, `src/pages/Estatisticas/Estatisticas.jsx`, `src/pages/Dashboard/Dashboard.jsx`.
5. **Afeta:** leitura de indicadores e gráficos.
6. **Riscos:** mudar rótulos/escopos altera a interpretação do usuário — decidir com o responsável do produto antes de implementar F25/F27.
7. **Como testar:** comparação visual dos cards com e sem filtro; série com lacunas; teste de `serieTemporal`.
8. **Aceite:** rótulos sem ambiguidade; linha não conecta períodos sem dados (se aprovado); escopo explícito em cada card.
9. **Depende de:** T-13, T-17; F25/F27 exigem decisão registrada.

#### T-27 — Refatoração ampla de estado (F04, F09) — ADIADA
1. **O que fazer (quando aprovado):** substituir o objeto `app` único por contexto/domínios com seletores, invalidando apenas o domínio alterado; remover prop drilling.
2. **Por que:** evita re-render global e reduz acoplamento.
3. **Resolve:** F04 e F09 (parcialmente mitigados por T-14).
4. **Arquivos prováveis:** `src/hooks/useAppData.js`, `src/App.jsx`, todas as páginas.
5. **Afeta:** arquitetura inteira.
6. **Riscos:** alto risco de regressão e esforço desproporcional ao porte atual.
7. **Como testar:** suíte completa + roteiro manual de todas as telas.
8. **Aceite (para reabertura):** decisão registrada; só executar se o volume de dados/uso justificar.
9. **Depende de:** T-14, T-18.

---

## 5. ORDEM DE EXECUÇÃO E DEPENDÊNCIAS

### 5.1 Grafo de dependências

```
T-01 ──> T-02 ──> T-03 ──> T-04 ──> T-05
  │        │        │        │        T-06
  │        │        │        └──────> T-12
  │        │        └───────────────> T-10 ──> T-25
  │        │                          │
  │        ├──> T-07                  ├──> T-18 ──> T-22
  │        ├──> T-08                  │       └──> T-11 ──┘
  │        ├──> T-09 ──> T-15         │
  │        ├──> T-13 ──> T-26         │
  │        └──> T-14 ──> T-17 ──> T-23
  │                 │         └──> T-26
  │                 └──> T-19
  └──────────────────> T-16
T-06 ──> T-21
```

### 5.2 Ondas de execução (uma tarefa por vez)

| Onda | Tarefas | Objetivo |
|---|---|---|
| 1 — Estancar riscos | T-01, T-02, T-03, T-04 | Eliminar loop, crashes, tela branca e importação insegura |
| 2 — Estabilizar operação | T-05 a T-15 | Avisos, quota, settings, seed, regras, rotas, backup, intervalos, desempenho básico, robustez de UI |
| 3 — Sustentar evolução | T-16 a T-21 | Migração, consolidações, testes/CI/lint, gráficos, segurança, métricas |
| 4 — Polir | T-22 a T-26 | Documentação, a11y, bloqueio de escrita, dirty state, consistência estatística |
| Backlog | T-27 | Refatoração ampla de estado, somente se justificada |

### 5.3 Regras de execução para o agente Build
1. Executar **uma tarefa por vez**, na ordem das ondas, respeitando as dependências da tarefa.
2. Antes de começar: rodar `npm test` e registrar a linha de base (10/10).
3. Depois de cada tarefa: rodar `npm test`; se a tarefa tocar UI, executar o roteiro manual descrito; se tocar storage, testar em duas abas.
4. Não misturar tarefas no mesmo commit quando elas tocarem arquivos diferentes com riscos distintos; commits pequenos e descritivos.
5. Não alterar comportamento não previsto na tarefa; qualquer descoberta nova deve ser registrada como achado adicional (com ID provisório `N-xx`) sem renumerar F01–F45.
6. Ao concluir uma tarefa, atualizar a coluna “Concluído quando” correspondente no controle de execução, citando o teste que comprova.

---

## 6. ESTRATÉGIA DE VERIFICAÇÃO E RISCOS TRANSVERSAIS

### 6.1 Matriz de verificação por ambiente

| Verificação | `npm run dev` | `npm run standalone` (file://) | CI |
|---|---|---|---|
| App carrega e navega por todas as páginas | Obrigatório | Obrigatório | — |
| Criar/editar/excluir registro e matéria | Obrigatório | Obrigatório | Testes de serviço |
| Exportar/importar backup (válido e inválido) | Obrigatório | Obrigatório | Testes de validação |
| Sincronização com 2 abas | Obrigatório | Recomendado | Teste de storage |
| Reset/restauração e avisos | Obrigatório | Obrigatório | Testes de storage |
| Voltar/Avançar e hash inválido | Obrigatório | Obrigatório | Teste de rota (a partir de T-18) |
| Layout 320/375/700/1000 px | Obrigatório | Obrigatório | — |
| Teclado e leitor de tela (modal/gráficos) | Obrigatório | Recomendado | — |

### 6.2 Riscos transversais

| Risco | Mitigação |
|---|---|
| Regressão em dados já gravados | Manter compatibilidade; migrações testadas; backup interno antes de migrar; nunca apagar dados sem confirmação |
| Sanitização mascarar dados ruins | Corrigir apenas o seguro; sinalizar o restante; registrar aviso no estado |
| Testes frágeis por depender de `localStorage` global | Mock determinístico e reset entre testes (padrão já usado em `tests/regras.test.js`) |
| Duplicação de lógica durante a transição | Tarefas de consolidação (T-17) depois das correções, com testes que garantem equivalência |
| Mudança de comportamento percebida pelo usuário | Registrar decisões de produto (F25/F27) e comunicar mudanças de rótulo |
| CSP quebrar o standalone | Testar os dois modos em T-20; aplicar CSP apenas na versão servida se necessário |

### 6.3 Definição de pronto global
Uma tarefa só é considerada concluída quando: código implementado; teste automatizado adicionado/atualizado quando aplicável; `npm test` verde; roteiro manual da matriz 6.1 executado nos ambientes indicados; nenhuma regressão nas telas Dashboard, Registro, Histórico, Matérias, Estatísticas e Configurações; e critério de aceitação da tarefa comprovado.

---

## 7. AUDITORIA DE COMPLETUDE

### 7.1 Contagem

| Métrica | Total |
|---|---|
| Achados identificados no relatório (F01–F45) | **45** |
| Achados contemplados na matriz e nas fases | **45** |
| Achados com correção prevista nesta rodada | **43** |
| Achados com correção adiada e mitigação registrada (F04, F09) | **2** |
| Achados que exigem investigação/decisão antes de concluir (F25, F27, F36) | **3** (sobrepostos aos 43) |
| Achados sem qualquer ação ou justificativa | **0** |

### 7.2 Conferência individual (ID → tarefa)

`F01→T-22` · `F02→T-18` · `F03→T-03` · `F04→T-14/T-27` · `F05→T-10` · `F06→T-16` · `F07→T-08` · `F08→T-17` · `F09→T-27` · `F10→T-07` · `F11→T-01` · `F12→T-02` · `F13→T-05` · `F14→T-01` · `F15→T-06` · `F16→T-04` · `F17→T-11` · `F18→T-12` · `F19→T-21` · `F20→T-09` · `F21→T-02` · `F22→T-26` · `F23→T-13` · `F24→T-13` · `F25→T-26` · `F26→T-17` · `F27→T-26` · `F28→T-10` · `F29→T-25` · `F30→T-15` · `F31→T-15` · `F32→T-15` · `F33→T-23` · `F34→T-23` · `F35→T-24` · `F36→T-20` · `F37→T-04/T-12` · `F38→T-14` · `F39→T-19` · `F40→T-19` · `F41→T-14` · `F42→T-18` · `F43→T-01/T-10/T-17` · `F44→T-01` · `F45→T-22`

**Resultado:** todos os 45 identificadores possuem tarefa e critério de conclusão; nenhum foi descartado ou renomeado.

### 7.3 Contradições, imprecisões e pontos a confirmar no relatório original

| # | Ocorrência | Tratamento no plano |
|---|---|---|
| C1 | A lista de prioridades do relatório descreve “F30 = mensagem de exclusão de matéria” e “F31 = bloquear duplo envio”, mas o corpo do relatório define **F30 = “Invalid Date”**, **F31 = mensagem de exclusão** e **F32 = duplo envio** | Adotado o **corpo** como canônico (decisão registrada); a matriz usa F30/F31/F32 conforme o corpo |
| C2 | F21 é explicitamente “sintoma de F12”, mas recebeu ID próprio | Mantido como item separado na matriz; tratado conjuntamente em T-02 para não duplicar implementação |
| C3 | F43 e F45 são “consolidações” de outros achados, não defeitos independentes | Mantidos por rastreabilidade, mapeados para as tarefas dos achados de origem |
| C4 | F37 não tem prioridade isolada na seção de segurança; o plano a classifica como “Alta (via F16/F18)” | Prioridade **inferida** e explicitamente marcada como tal |
| C5 | O relatório afirma que `dist-standalone/pagina.html` não existe, embora o script declare gerá-lo | Necessita verificação no início de T-22 (pode ser artefato desatualizado ou mudança de script) |
| C6 | A afirmação de que “qualquer extensão” pode ler o LocalStorage é imprecisa (depende de permissão da extensão) | Mantida a preocupação de fundo; o plano evita prometer segurança absoluta e trata como risco contextual |
| C7 | O relatório registra que os 10 testes passam e, ao mesmo tempo, afirma a existência do loop entre abas | Não é contradição: o loop não é coberto pelos testes atuais; T-18 adiciona cobertura |
| C8 | A recomendação de CSP precisa conviver com o build standalone (`file://`) | Convertida em investigação explícita em T-20, com teste nos dois modos |

### 7.4 Achados destinados à investigação

- **F25** (linha temporal atravessa lacunas): a correção exige decisão de produto sobre representar ou não a ausência de estudo; o plano implementa segmentação apenas após aprovação.
- **F27** (escopo inconsistente entre cards): decidir se os cards passam a respeitar o filtro global ou se apenas recebem rótulo explícito.
- **F36** (LocalStorage em texto puro/CSP): o alcance da CSP depende do modo de distribuição (`localhost` × `file://`); a parte de CSP para `file://` precisa de teste.

### 7.5 Achados não implementados nesta rodada (com justificativa)

| Achado | Justificativa | Mitigação |
|---|---|---|
| **F04** (recarga integral do estado) | Refatoração de estado/contexto tem custo e risco desproporcionais ao porte atual; o relatório não a considera bloqueante | T-14 aplica índices e `useMemo`, reduzindo recálculo e re-render; T-27 registra a reabertura condicionada a volume/uso |
| **F09** (prop drilling de `app`) | Depende da mesma refatoração de F04; não há ganho funcional imediato | Mantido no backlog (T-27); sem mudança de contrato das páginas nesta rodada |

> **Adiamentos parciais (não são achados):** migração integral para TypeScript (dentro de F02), Web Worker de importação (dentro de F18), virtualização de listas (dentro de F38) e adoção de biblioteca de rotas (alternativa a F28) ficam fora desta rodada por não serem necessários à correção dos defeitos.

### 7.6 Pendências e dúvidas técnicas a resolver antes/durante a execução

1. **Política de sanitização (T-02):** corrigir silenciosamente, descartar ou sinalizar registros inválidos? Recomendação: corrigir o seguro e sinalizar o restante.
2. **Backups antigos com timestamps vazios (T-04):** aceitar e preencher, ou rejeitar? Definir antes de endurecer a validação.
3. **Tetos numéricos da importação (T-12):** valores concretos de registros/matérias/assuntos e tamanho de campo precisam ser calibrados com uso real.
4. **CSP no modo standalone (T-20):** verificar se o bundle inline exige `'unsafe-inline'`; se exigir, aplicar CSP apenas na versão servida e documentar.
5. **Decisões de produto (F25/F27):** aprovar segmentação da linha e escopo dos cards antes de alterar a leitura estatística.
6. **“Apagar todos os dados” (T-20):** é funcionalidade nova sugerida pelo relatório; confirmar se entra no escopo.
7. **`pagina.html` (T-22):** confirmar se deve ser gerado/versionado ou se o artefato atual está defasado.
8. **Schema v2 (T-16):** não existe mudança de schema definida; a tarefa entrega apenas a infraestrutura de migração, sem alterar o formato atual.

### 7.7 Nota sobre a localização deste documento

O pedido original menciona `PLANO-IMPLEMENTACAO.md` na raiz do projeto. Como a sessão está em **modo de planejamento**, a gravação foi feita somente em `C:\Users\nathan.pereira\.opencode\plan\PLANO-IMPLEMENTACAO.md`, sem criar ou alterar qualquer arquivo do repositório. Para ter o arquivo na raiz do projeto, é necessário trocar para o modo de implementação e solicitar a cópia.

---

## 8. ENCERRAMENTO

Este plano cobre integralmente os 45 achados do relatório, preserva a arquitetura existente (React + Vite + JavaScript + CSS + LocalStorage + offline), não introduz backend nem dependências de runtime e organiza a execução em quatro ondas com dependências explícitas. A ordem prioriza, primeiro, eliminar o risco de loop entre abas, de tela branca e de importação insegura; depois, estabilizar regras e operação; em seguida, criar a infraestrutura de qualidade e segurança; e, por fim, refinar interface, acessibilidade e documentação.

**Nenhum código-fonte do projeto foi alterado, criado ou removido nesta etapa.**
