# PLANO COMPLEMENTAR DE CORREÇÕES — T-02

**Status:** T-02 implementada; revisão independente concluiu **“não aprovar ainda”**.
**Revisão do plano:** aprovado com ajustes em 2026-12-09; ver seções 1.1, 10.1 e 11.
**Natureza:** documento complementar. Não substitui nem altera `PLANO-IMPLEMENTACAO.md`.
**Escopo:** A1, A2, M1, M2, M3, M4, B1, B2, B3 e B4. Nenhum código será alterado nesta etapa; T-03 não será iniciada.
**Base preservada:** React + Vite + JavaScript + CSS + LocalStorage, sem backend e sem banco externo.

> **Nota de localização:** por restrição do modo Plan, este arquivo foi gravado em
> `C:\Users\nathan.pereira\.opencode\plan\PLANO-CORRECOES-T02.md`. Para tê-lo na raiz do
> repositório, copie-o após trocar para o modo Build.

---

## 1. Veredito e princípios de correção

A T-02 resolveu o sintoma imediato (crash e `NaN`), mas ainda mistura três responsabilidades:

1. **preservar** o dado bruto que veio do LocalStorage;
2. **preparar** o dado para exibição;
3. **decidir** o que entra nas estatísticas.

Enquanto essas camadas não estiverem separadas, qualquer endurecimento de validação, backup ou CRUD corre o risco de destruir informação ou de transformar valor inválido em valor aparentemente legítimo.

Princípios que orientam este plano:

1. **Nada é descartado na leitura.** Quantidade e ordem dos registros são preservadas.
2. **Coerção segura é permitida; substituição de significado não.** `"40"` pode virar `40`; campo ausente ou inválido **não** pode virar `0`.
3. **Três conjuntos explícitos:** preservado (todos), válido para cálculos (regras de domínio) e com problemas (diagnóstico). O conjunto válido é a única base estatística.
4. **Escrita cirúrgica.** Criar, editar ou excluir reescreve somente o registro afetado; os demais permanecem como estavam no armazenamento.
5. **Identidade de runtime separada da identidade persistida.** `_key` identifica a ocorrência na interface; `id` é o identificador persistido. ID sintético não é gravado.
6. **Backup do próprio app sempre reimportável.** Registros inválidos vão para quarentena, não para o lixo.
7. **Política estatística única.** Cards, tabelas e gráficos consomem o mesmo conjunto válido.
8. **UX de diagnóstico.** O usuário consegue localizar, entender e corrigir cada registro problemático.

### 1.1 Exigências adicionais aprovadas em 2026-12-09

| Exigência | Conteúdo | Onde se aplica | Critérios |
|---|---|---|---|
| **E1 — Preservação do conteúdo bruto** | Uma operação de CRUD sobre um registro não pode modificar, normalizar ou descartar silenciosamente **outros** registros problemáticos do mesmo array. Somente a ocorrência efetivamente modificada sofre alteração. | CT-04 | AC-04, AC-05, AC-17 |
| **E2 — Estabilidade dos identificadores** | `_key` identifica uma ocorrência específica, inclusive com IDs duplicados; edição/exclusão afetam só a ocorrência selecionada; reordenação e atualização da interface não associam a chave à ocorrência errada; `_key` não é persistida como identificador original; novos registros recebem IDs únicos; operações ambíguas são bloqueadas. | CT-05 | AC-06, AC-07, AC-08, AC-18 |
| **E3 — Data local** | A validação de data futura usa a data local do usuário, evitando inconsistências de fuso horário. | CT-01, CT-08, CT-09 | AC-09, AC-19 |
| **E4 — Implementação incremental** | A sequência de ondas é mantida, mas cada CT é implementada, testada e revisada individualmente antes de iniciar a seguinte. Ondas agrupam dependências; não autorizam execução paralela. | Seção 10.1 | AC-20 |

---

## 2. Validação da política de negócio proposta

A política em discussão foi confrontada com as regras vigentes em `validarRegistro()`, `validarBackup()`, nas regras 5.2/6.4/6.6, em T-04/F16 e em T-09/F20.

| # | Premissa proposta | Regra vigente | Conflito ou ajuste necessário | Decisão aprovada |
|---|---|---|---|---|
| 1 | Preservar todo registro na leitura | T-02 já preserva quantidade/ordem; T-04/F16 manda **recusar** backup inválido | Um backup gerado pelo app pode conter valor inválido e, pela regra atual, ser irrecusável na importação | **Aprovado:** backup v2 com quarentena e caminho tolerado para backup v1 legado |
| 2 | Não transformar inválido em valor legítimo | `normalizarRegistrosLidos()` converte ausente/inválido em `0`; a recomendação do plano é “corrigir o seguro e sinalizar o resto” | `0` é valor legítimo para sessão sem questões; usá-lo para campo ausente apaga a diferença entre “zero” e “desconhecido” | **Aprovado:** `null` para desconhecido e coerção apenas de tipo |
| 3 | Separar preservado, válido e a corrigir | `app.registros` é uma lista única; `resumir()` agrega tudo; registro só de estudo (`totalQuestoes: 0`, `tempoEstudo > 0`) é válido | Um único booleano “calculável” excluiria registro só de estudo das métricas de tempo e sessões | **Aprovado:** elegibilidade por métrica (`elegivelQuestoes` / `elegivelTempo`) |
| 4 | CRUD não destrói informação | `criarRegistro()` regrava a lista sanitizada inteira; `atualizarRegistro()` faz merge sobre o objeto sanitizado; `excluirRegistro()` filtra por `id` | Registro primitivo, campo bruto e duplicata são perdidos ou alterados por operações em outros registros | **Aprovado:** reescrita cirúrgica sobre o array bruto, reforçada por E1 |
| 5 | Garantir identificadores únicos e bloquear destruição ambígua | ID sintético `__sem_id_N` é gravado; ID repetido faz edição/exclusão atingir todas as ocorrências | Não é possível garantir unicidade persistida sem “consertar” dados existentes | **Aprovado:** `_key` de snapshot em runtime + IDs novos únicos + reparo explícito de duplicata, reforçado por E2 |
| 6 | Todo backup gerado pelo app tem recuperação compatível | `gerarBackup()` exporta a lista sanitizada; `validarBackup()` recusa valores inválidos, data futura e ID repetido | O app gera arquivo que ele mesmo recusa; valores brutos desaparecem da exportação | **Aprovado:** quarentena no backup v2 e importação tolerada de v1 |
| 7 | Cards, tabelas e gráficos usam a mesma política | `serieTemporal()` filtra data inválida; `resumir()` não; data futura passa em `isDataValida()`; `Materias` e `Configuracoes` usam todos os registros | O mesmo dado entra em um gráfico e fica fora de um card; “tudo” inclui data vazia | **Aprovado:** registro inválido não conta em nenhum agregado, nem em sessões/tempo |
| 8 | UX para localizar e entender problemas | Existe apenas contador global; o texto “revise-os no Histórico” não tem link, filtro nem marca por linha | O usuário não consegue saber qual registro está errado nem por quê | **Aprovado:** filtro “com problemas”, selo por linha e detalhe por campo |
| 9 | Data futura é inválida | `validarRegistro()` recusa futuro; `isDataValida()` não; leitura e backup não aplicam a regra | Regra 5.2 só existe no formulário; `2099-01-01` entra em cálculos e séries | **Aprovado:** regra local `data <= hojeLocal()` e tratamento no backup, reforçada por E3 |
| 10 | Item inativo não deve invalidar histórico | T-09/F20 impede **novo** registro em item inativo, mas permite editar registro legado | Se a leitura marcar item inativo como problema, histórico legado sai das estatísticas indevidamente | **Aprovado:** inativo **não** é problema de leitura |
| 11 | Backup com timestamp vazio | T-04/F16 quer `createdAt`/`updatedAt` ISO válidos; registros antigos podem ter string vazia | Endurecer agora pode recusar backup legítimo gerado pelo app | **Aprovado:** v2 aceita timestamp vazio até T-04 definir a migração |
| 12 | Registro só de estudo é válido | Regra 6.6: `totalQuestoes = 0` não tem aproveitamento, mas pode ter tempo | Se “válido para cálculo” exigir questões, o tempo e a sessão desaparecem | **Aprovado:** conta em sessões/tempo e não em questões/aproveitamento |

**Conclusão da validação:** as premissas são compatíveis com o produto. As **nove decisões** foram aprovadas em 2026-12-09 e as **quatro exigências adicionais (E1–E4)** foram incorporadas na seção 1.1. A implementação fica condicionada ao cumprimento individual de cada CT, conforme a seção 10.1. Os grupos aprovados são:

1. backup v2 com quarentena + importação tolerada de v1;
2. `null` para valor desconhecido (em vez de `0`);
3. elegibilidade por métrica + contagem de sessões;
4. `_key` de snapshot + IDs novos únicos + reparo explícito;
5. data futura local e tratamento de timestamp vazio.

---

## 3. Modelo único de classificação e elegibilidade

### 3.1 Contrato

Criar um contrato único, reutilizado por leitura, formulário, cálculos, backup e exclusão de matéria:

```js
avaliarRegistro(bruto, { materias, assuntos }, ref = hojeLocal())
// -> {
//      problemas: [{ campo, mensagem }],
//      valido: boolean,              // regras de domínio para estatística
//      elegivelQuestoes: boolean,    // valido && totalQuestoes > 0
//      elegivelTempo: boolean,       // valido (inclui só estudo)
//      problemasIdentidade: [...]    // id ausente/repetido (não invalida estatística)
//    }
```

### 3.2 Regras de domínio

- **Data:** string `AAAA-MM-DD` calendário-válida e `<= ref`, em que `ref` é a **data local do usuário**. Data futura gera problema `data futura` e `valido = false`.
- **Matéria:** string não vazia e existente. Ausente/não encontrada ⇒ `valido = false`.
- **Assunto:** vazio/`null` é aceitável; se informado, deve ser string existente e pertencer à matéria. Assunto de outra matéria/não encontrado ⇒ `valido = false`.
- **Total de questões:** inteiro `>= 0`.
- **Acertos:** inteiro `>= 0`; se `totalQuestoes > 0`, `acertos <= totalQuestoes`.
- **Tempo de estudo:** inteiro `>= 0`.
- **Estudo sem questões:** `totalQuestoes = 0` e `acertos = 0` é válido **somente** se `tempoEstudo > 0`; conta em sessões/tempo, não em questões/aproveitamento.
- **Invariante final:** `totalQuestoes > 0` ou `tempoEstudo > 0`.
- **Item inativo:** não é problema de leitura; é apenas impedimento de **novo** registro (T-09/F20).
- **Campos de identidade e metadados:** `id` ausente/repetido e `createdAt`/`updatedAt` inválidos são problemas, mas **não** retiram o registro das estatísticas, pois não afetam os números.

#### 3.2.1 Regra de data local

- `hojeLocal()` deve montar `AAAA-MM-DD` a partir de `getFullYear()`, `getMonth()` e `getDate()` locais, como o `toISO()` atual.
- **Não usar** `toISOString()` nem `new Date('AAAA-MM-DD')` para a regra de futuro: `toISOString()` converte para UTC e pode adiantar/atrasar o dia.
- A comparação é lexical entre strings `AAAA-MM-DD` locais: `data > hojeLocal()` significa futuro.
- O `exportadoEm` do backup continua em ISO/UTC por ser metadado; a regra de negócio usa apenas a data local do registro.
- Testes devem injetar `ref` e cobrir virada de dia/fuso sem depender do relógio da máquina.

### 3.3 Consequências estatísticas

| Conjunto | Composição | Uso |
|---|---|---|
| `registros` | todos, preservados e normalizados para exibição | Histórico, diagnóstico, exportação |
| `registrosValidos` | `valido === true` | base de todos os agregados |
| `registrosComProblemas` | `problemas.length > 0` | alerta global, filtro do Histórico |
| `elegivelQuestoes` | `valido && totalQuestoes > 0` | questões, acertos, erros, aproveitamento, médias por questão |
| `elegivelTempo` | `valido` | tempo, sessões |

**Regra:** registro inválido não entra em **nenhum** agregado, nem em sessões, nem em tempo. Registro só de estudo válido entra em sessões/tempo e fica fora das métricas de questões.

---

## 4. Matriz de rastreabilidade

| ID | Evidência reproduzida | Causa raiz | Correção | Arquivos principais | Teste | Critério de aceitação |
|---|---|---|---|---|---|---|
| **A1** | `resumir([{ totalQuestoes: -10, acertos: 5 }])` devolve questões `-10` e erros `-15`; `acertos: -5` gera `-50%`; `15/10` gera `150%`; mistura `20/10` válido com `-10/0` inválido dá `100%` em vez de `50%` | `resumir()` soma valores de domínio inválidos; não existe filtro de elegibilidade | CT-01, CT-02, CT-03 | `utils/registroRegras.js`, `utils/calculations.js`, `hooks/useAppData.js`, páginas | `tests/calculos.test.js` | Nenhum agregado negativo ou acima de 100%; válido + inválido = somente válido; `ignorados` explícito |
| **A2** | Registro sem `totalQuestoes`/`acertos` é sinalizado, mas após `criarRegistro()` é persistido como `{totalQuestoes: 0, acertos: 0}` e deixa de constar em `problemas`; primitivo `42` vira objeto neutro na próxima escrita | Normalizador substitui ausente por `0`; escrita parte da lista sanitizada e regrava tudo | CT-01, CT-04 | `utils/validators.js`, `services/registroService.js`, `components/forms/RegistroForm.jsx` | `tests/registros.test.js` | Ausente permanece desconhecido (`null`); criar/editar outro registro não altera, normaliza nem descarta nenhum outro item, inclusive problemáticos; primitivo permanece primitivo até correção explícita |
| **M1** | Duas ocorrências `dup` são editadas/excluídas juntas; `__sem_id_2` real colide com ID sintético da posição; excluir o sintético remove ambos | ID sintético é fabricado e persistido; operações usam apenas `id` | CT-04, CT-05 | `utils/validators.js`, `services/registroService.js`, `pages/Historico/Historico.jsx` | `tests/registros.test.js` | `_key` identifica a ocorrência inclusive com IDs duplicados e permanece associada após reordenação/filtro; edição/exclusão afeta uma só; `_key` não é persistida; operação por `id` ambíguo é bloqueada; nenhum ID sintético é gravado |
| **M2** | Round-trip funciona para `banca` ausente, mas é recusado para `totalQuestoes: -1`, data `2026-02-30` e primitivo `42`; exportação sanitizada omite os valores brutos | Exportação usa lista sanitizada; importação valida com regra mais rígida que a geração | CT-09 | `services/backupService.js`, `utils/validators.js`, `pages/Configuracoes/Configuracoes.jsx` | `tests/backup.test.js` | Todo backup gerado pelo app reimporta sem perda; inválidos vão para quarentena; v1 legado é recuperável com aviso; v2 canônico inválido é recusado |
| **M3** | Alerta mostra apenas “Há N registros…”; `problemas` tem `{indice, id, motivos}`, mas nada é exibido por linha; “revise-os no Histórico” não tem link nem âncora | Diagnóstico só global; falta UX por registro | CT-07 | `App.jsx`, `pages/Historico/Historico.jsx`, `styles/global.css` | Teste de helper + checklist manual | Alerta leva ao Histórico já filtrado; linha tem selo, detalhe por campo e ação de correção; filtro acessível |
| **M4** | Registro `2099-01-01` recebe `problemas: []`, entra em `resumir()` e estende `serieTemporal()` até 2099 | `isDataValida()` não compara com hoje; leitura não aplica regra 5.2 | CT-01, CT-03, CT-09 | `utils/dates.js`/`utils/registroRegras.js`, `utils/calculations.js`, `utils/validators.js` | `tests/registros.test.js`, `tests/calculos.test.js`, `tests/backup.test.js` | Data futura segundo a data local é problema, fica fora de agregados/séries e é recusada na seção canônica do backup |
| **B1** | `serieTemporal()` filtra data inválida, mas `resumir(filtrados)` inclui esses registros no período “tudo” | Falta pipeline único de elegibilidade | CT-02, CT-03 | `hooks/useAppData.js`, `utils/calculations.js`, `pages/Dashboard/Dashboard.jsx`, `pages/Estatisticas/Estatisticas.jsx` | `tests/calculos.test.js` | Mesmo conjunto de registros alimenta cards, tabelas e séries; contagem e somas coincidem |
| **B2** | Tempo negativo renderiza `-1 h -2 min`; `Percentual` trata `150%` como “ok” | `formatTempo()` e `Percentual` não validam domínio | CT-06 | `utils/formatters.js`, `components/common/ui.jsx`, `styles/global.css`, `pages/Historico/Historico.jsx` | `tests/formatadores.test.js` | Valor impossível mostra `—`/selo “inválido”, nunca cor de sucesso; tempo negativo não é formatado como duração |
| **B3** | `excluirMateria('m1')` com registros brutos `[null, {materiaId:'m1'}]` lança `TypeError: Cannot read properties of null (reading 'materiaId')`; a página exibe a mensagem crua | Serviço lê o array bruto e chama `.materiaId` em qualquer item; não considera assuntos da matéria | CT-10 | `services/materiaService.js`, `pages/Materias/Materias.jsx` | `tests/materias.test.js` | Nenhuma exceção com `null`/primitivo; vínculo real bloqueia com contagem; exclusão sem vínculo funciona |
| **B4** | `formatData('')` renderiza `Invalid Date`; valores impossíveis aparecem sem indicação por linha | `formatData()` não é defensivo; linha do Histórico calcula mesmo quando inválido | CT-06, CT-07 | `utils/formatters.js`, `pages/Historico/Historico.jsx` | `tests/formatadores.test.js` + checklist | Data inválida mostra `—`; linha problemática não exibe cálculo enganoso e traz selo de revisão |

### 4.1 Vínculo com os achados originais

| Correção | Achados originais |
|---|---|
| A1, A2, M1, M3, B1 | F12 e F21 (T-02) |
| M2, M4 | F16 e F37 (T-04) |
| B2, B4 | F30 (T-15), com sintoma em F12 |
| B3 | F12 (T-02) e F20 (T-09) |

---

## 5. Tarefas corretivas priorizadas

### CT-01 — Contrato único de classificação e elegibilidade (P0)

**Objetivo:** uma única função decide o que é problema, o que é válido e o que é elegível por métrica.

**Achados:** A1, A2, M4, B1.

**Arquivos:**
- novo `src/utils/registroRegras.js` (ou bloco equivalente em `validators.js`);
- `src/utils/validators.js` (passa a reutilizar as regras);
- `src/utils/dates.js` (helper de data não futura).

**Mudanças:**
- Implementar `avaliarRegistro()` e `classificarRegistros()`.
- `validarRegistro()` do formulário passa a usar as mesmas funções de regra, acrescentando apenas a mensagem de campo.
- `normalizarRegistrosLidos()` passa a devolver `{ registros, problemas, resumo }`; cada registro recebe `_key`, `_valido`, `_elegivelQuestoes`, `_elegivelTempo` (campos internos, nunca persistidos).
- `id` ausente permanece ausente (não fabricar `__sem_id_N`).
- Data futura, segundo `hojeLocal()`, gera problema `data futura`. A regra não usa UTC.
- Identidade (`id` repetido/ausente) e timestamps inválidos entram em `problemasIdentidade`, sem invalidar estatística.

**Dependências:** nenhuma.

**Riscos:** divergência entre regra do formulário e regra de leitura. Mitigação: uma única implementação de regra e testes de tabela comparando as duas portas.

**Testes:** válido; só estudo; ausente; negativo; acertos > total; data inválida; data futura; virada de dia/fuso com `ref` injetado; matéria/assunto órfão; matéria inativa; ID repetido/ausente; timestamp inválido.

**Aceite:** o mesmo registro recebe a mesma classificação no formulário e na leitura; estudo só de estudo é válido; item inativo não é problema; data futura segundo a data local é problema.

---

### CT-02 — Separar preservado de válido no estado da aplicação (P0)

**Objetivo:** impedir que páginas escolham listas diferentes para calcular.

**Achados:** A1, B1, M3.

**Arquivos:**
- `src/hooks/useAppData.js`;
- `src/App.jsx`;
- `src/pages/Dashboard/Dashboard.jsx`;
- `src/pages/Estatisticas/Estatisticas.jsx`;
- `src/pages/Materias/Materias.jsx`;
- `src/components/dashboard/Highlights.jsx`.

**Mudanças:**
- `useAppData` expõe `registros`, `registrosValidos`, `registrosComProblemas`, `problemasRegistros` e `resumoRegistros`.
- Dashboard/Estatísticas/Materias/Highlights usam **somente** `registrosValidos` para qualquer agregação.
- Histórico continua recebendo `registros` (todos) para exibir e diagnosticar.
- Empty states distinguem “não há registros” de “há registros, mas nenhum válido para cálculo”.
- `Configuracoes` mostra contagem de preservados e de válidos.

**Dependências:** CT-01.

**Riscos:** esquecer uma página e manter cálculo sobre `app.registros`. Mitigação: grep por `app.registros` em páginas de agregação e teste de consistência.

**Testes:** fixture com 3 válidos + 2 inválidos; todos os agregados devem usar 3; cards, tabelas e série devem bater.

**Aceite:** nenhuma página de estatística consome `app.registros` diretamente; contagens e somas coincidem entre cards, tabelas e gráficos.

---

### CT-03 — Cálculos defensivos e coerentes (P0)

**Objetivo:** `resumir`, `agrupar`, `porBanca` e `serieTemporal` não produzirem valores impossíveis nem divergirem da elegibilidade.

**Achados:** A1, B1, M4.

**Arquivos:**
- `src/utils/calculations.js`;
- `src/utils/registroRegras.js` (se necessário para o filtro).

**Mudanças:**
- `resumir()` ignora item que não seja objeto, número não finito, negativo, `acertos > total` ou “sem questões e sem tempo”; devolve `ignorados`.
- `calcularErros`, `calcularAproveitamento` e `calcularPercentualErros` devolvem `null` para entrada inválida, em vez de valor negativo/enganoso.
- `agrupar()` e `porBanca()` continuam tolerantes a entrada parcial.
- `serieTemporal()` exclui `_valido === false`, data inválida e data futura; quando não há intervalo explícito, limita o eixo a `hojeLocal()`.
- `filtrarPorIntervalo()` não deve introduzir registro sem data válida quando recebe lista bruta; a página deve passar a lista válida.

**Dependências:** CT-01, CT-02.

**Riscos:** mudar a semântica de `sessoes` (inválidos deixam de contar). Isso é intencional; comunicar na UI.

**Testes:** mistura válido/inválido; estudo só de estudo; negativo; `15/10`; `0/10`; data vazia; data futura; `resumir(undefined)`; `porBanca` sem banca.

**Aceite:** nenhum agregado negativo ou `NaN`; `ignorados` corresponde à quantidade excluída; série e resumo usam o mesmo conjunto.

---

### CT-04 — Preservação de ausência e de dados brutos na leitura/escrita (P0)

**Objetivo:** CRUD não destruir o que não foi editado e não transformar ausência em zero.

**Achados:** A2, M1.

**Arquivos:**
- `src/utils/validators.js` (`normalizarRegistrosLidos`, `normalizarRegistro`);
- `src/services/registroService.js`;
- `src/components/forms/RegistroForm.jsx`.

**Mudanças:**
- Campo numérico ausente/inválido vira `null`, não `0`.
- `normalizarRegistro()` (formulário) só é aplicado após validação; nunca é usado para “reparar” registro lido.
- `criarRegistro()` lê o array bruto, acrescenta o novo item e grava; não reescreve os existentes a partir da lista sanitizada.
- **Invariante E1 — preservação do conteúdo bruto:** qualquer operação de CRUD sobre um registro não pode modificar, normalizar, reordenar nem descartar silenciosamente os demais itens do array bruto, inclusive `null`, primitivos e objetos problemáticos. Somente a ocorrência efetivamente modificada sofre alteração.
- `atualizarRegistro(chave, entrada)` relê o array bruto, localiza **uma** ocorrência por `_key`, valida a entrada e substitui apenas ela; preserva campos desconhecidos do objeto bruto; se o bruto for primitivo, a substituição é explícita (correção), com aviso.
- `excluirRegistro(chave)` remove **uma** ocorrência; se receber apenas `id` e houver mais de uma, lança erro de ambiguidade.
- Verificação otimista: antes de gravar, confirmar que a ocorrência na posição ainda corresponde ao `_key`/conteúdo esperado; se outra aba alterou, abortar com mensagem.
- `RegistroForm` trata `null` como campo vazio; exibe aviso de “valor ausente/inválido” e exige correção antes de salvar.

**Dependências:** CT-01.

**Riscos:** alto — é o coração da integridade. Fazer com testes primeiro (red → green) e não misturar com mudanças visuais.

**Testes:** criar após registro problemático; atualizar um de dois `dup`; excluir um de dois `dup`; registro sem ID; primitivo `42`; campo desconhecido preservado; colisão de ID novo; concorrência simulada; **diff completo do array bruto antes/depois**; operação em registro válido não normaliza vizinhos; operação em registro problemático não altera os demais.

**Aceite:** o array bruto permanece byte a byte idêntico exceto pela ocorrência alterada; nenhum outro item é normalizado, removido ou reordenado; ausência continua ausente; nenhum primitivo é convertido em objeto sem ação explícita.

---

### CT-05 — Identidade, unicidade e bloqueio de operação ambígua (P0)

**Objetivo:** nenhuma ação destrutiva atinge mais de um registro por engano.

**Achados:** M1.

**Arquivos:**
- `src/utils/validators.js`;
- `src/services/registroService.js`;
- `src/utils/ids.js`;
- `src/pages/Historico/Historico.jsx`.

**Mudanças:**
- `_key` identifica a ocorrência específica, inclusive com `id` duplicado, e é estável durante o snapshot de leitura. Esquema: `_key = <snapshotId>:<indiceOriginal>:<id ?? 'sem-id'>`; `snapshotId` é um nonce gerado em cada leitura.
- A chave acompanha o objeto da ocorrência; reordenação visual, filtro, paginação ou atualização de estado não reatribuem `_key` a outra ocorrência.
- `_key` é campo interno de runtime: não é persistida no LocalStorage, não vai para o backup e não substitui `id`.
- Edição e exclusão recebem `_key` e afetam exclusivamente a ocorrência selecionada.
- Em recarga, novas `_key` são geradas; estado antigo (por exemplo, modal aberto) é invalidado pela verificação otimista e não pode atingir outra ocorrência.
- Serviço aceita `_key`; operações por `id` ambíguo são recusadas com mensagem “Há N registros com este identificador; selecione a linha desejada”.
- Edição de registro sem `id` atribui um `id` novo **na gravação explícita**.
- Edição de duplicata oferece “gerar novo identificador para esta ocorrência” (padrão para a linha editada), com aviso; não altera as demais.
- `novoId()` é verificado contra todos os IDs brutos; em colisão, gera novamente.
- Nenhum `id` sintético é persistido.

**Dependências:** CT-04.

**Riscos:** mudança de contrato das funções de serviço; atualizar todos os chamadores. Chave baseada apenas em índice seria instável sob reordenação; por isso o esquema inclui `snapshotId` e verificação otimista.

**Testes:** duplicata; ID sintético que colide com ID real; exclusão por ID ambíguo; exclusão por `_key`; edição de sem ID; colisão de `novoId` simulada; reordenação da lista exibida; filtro/paginação; recarga com `_key` antiga; confirmação de que `_key` não aparece no JSON persistido nem no backup.

**Aceite:** toda operação de linha afeta exatamente uma ocorrência; `_key` permanece associada à mesma ocorrência durante o snapshot mesmo após reordenação/filtro; `_key` nunca é persistida; IDs novos são únicos; duplicata só é reparada por ação explícita; operações ambíguas são bloqueadas.

---

### CT-06 — Formatadores e sinalização visual de valor inválido (P1)

**Objetivo:** valor impossível nunca parecer legítimo.

**Achados:** B2, B4.

**Arquivos:**
- `src/utils/formatters.js`;
- `src/components/common/ui.jsx`;
- `src/styles/global.css`;
- `src/pages/Historico/Historico.jsx`.

**Mudanças:**
- `formatTempo(null|undefined|NaN|negativo)` → `—`; `0` continua `0 min`.
- `formatData`, `formatDataCurta` e `formatBloco` retornam `—` para data inválida.
- `Percentual`: `null` → `—`; valor fora de `0–100` recebe classe `invalid` e rótulo “valor inválido”, nunca tom de sucesso.
- Linha do Histórico: se `_valido === false`, percentual/erros mostram `—` e a linha recebe selo “Revisar”; o valor bruto pode ser exibido com estilo de aviso para diagnóstico.
- `calcularErros` inválido → `—`, não `0`.

**Dependências:** CT-01, CT-02.

**Riscos:** mudanças visuais amplas; validar contraste e leitura em tabela responsiva.

**Testes:** `tests/formatadores.test.js` com `null`, `''`, `'2026-02-30'`, `-62`, `150`, `0`, `65`.

**Aceite:** nenhuma tela exibe `Invalid Date`, `NaN`, tempo negativo formatado como duração ou `150%` como sucesso.

---

### CT-07 — UX para localizar, entender e corrigir problemas (P2)

**Objetivo:** transformar o contador global em fluxo de diagnóstico acionável.

**Achados:** M3, B4.

**Arquivos:**
- `src/App.jsx`;
- `src/pages/Historico/Historico.jsx`;
- `src/pages/Dashboard/Dashboard.jsx`;
- `src/pages/Estatisticas/Estatisticas.jsx`;
- `src/styles/global.css`.

**Mudanças:**
- Alerta global vira botão “Ver registros com problemas”, com contagem e `aria-live`.
- `App` mantém um estado de foco `focoProblemas`; ao clicar, navega para `historico` com esse foco. (Não depende de refatoração de rotas; T-10 pode substituir depois.)
- Histórico:
  - chips “X registros · Y válidos · Z com problemas”;
  - botão “Mostrar somente com problemas”;
  - coluna “Situação” com selo “Revisar”;
  - expansão/detalhe listando `campo: mensagem` de cada problema;
  - âncora `id="registro-<key>"` e foco no primeiro problema;
  - modal de edição com faixa “Este registro tem N problemas; corrija antes de salvar”.
- Dashboard/Estatísticas: faixa “N registros preservados não entram nos cálculos” com link para o Histórico filtrado.
- Materiais: desempenho usa válidos; nota quando há registros excluídos.
- Acessibilidade: texto além de cor, foco visível, `role="status"` para o resumo, navegação por teclado.

**Dependências:** CT-02, CT-06.

**Riscos:** excesso de ruído visual. Mitigação: resumo discreto no topo e detalhe sob demanda.

**Testes:** helper puro `filtrarComProblemas`; checklist manual de teclado, foco, link e modal.

**Aceite:** é possível ir do alerta global a uma linha problemática, ver todos os motivos e abrir a correção sem passar por telas não relacionadas.

---

### CT-08 — Regra de data futura (P1, absorvida por CT-01/03/09)

**Objetivo:** aplicar a regra 5.2 de forma única.

**Achados:** M4, B1.

**Mudanças:**
- `avaliarRegistro()` marca `data futura` comparando com `hojeLocal()`.
- `hojeLocal()` monta `AAAA-MM-DD` com ano/mês/dia locais; **não** usa `toISOString()` nem converte para UTC.
- Leitura exclui a data futura dos agregados e da série.
- `validarBackup()` recusa data futura na seção canônica usando a mesma regra local.
- `serieTemporal()` não estende o eixo além de `hojeLocal()` quando o intervalo é automático.
- A comparação é lexical entre strings `AAAA-MM-DD` locais. Um registro “de amanhã” em outro fuso não deve ser aceito por engano; se o dado foi gerado em outro fuso, o usuário corrige a data ou o registro permanece sinalizado.
- `exportadoEm` do backup continua ISO/UTC por ser metadado; não é usado para a regra de futuro.

**Dependências:** CT-01.

**Testes:** `hojeLocal()`; `hojeLocal()+1`; `2099-01-01`; data vazia; data inválida; virada de dia com `ref` injetado; cenário de fuso em que UTC já é o dia seguinte.

**Aceite:** data futura, segundo a data local do usuário, nunca conta em card/tabela/série e é recusada como dado canônico de backup.

---

### CT-09 — Backup v2 com quarentena e recuperação de v1 (P0)

**Objetivo:** todo backup gerado pelo app ser reimportável sem perda, inclusive quando há registros problemáticos.

**Achados:** M2, M4 (backup), A2 (preservação).

**Arquivos:**
- `src/data/config.js` (nova constante de versão de backup, separada de `SCHEMA_VERSION` de storage);
- `src/services/backupService.js`;
- `src/utils/validators.js` (`validarBackup`);
- `src/pages/Configuracoes/Configuracoes.jsx`;
- `src/services/storageService.js` (se necessário para snapshot pré-importação).

**Formato v2 proposto:**

```json
{
  "app": "pmmg-tracker",
  "appVersion": "1.0.0",
  "schemaVersion": 2,
  "exportadoEm": "2026-12-09T...",
  "dados": {
    "materias": [],
    "assuntos": [],
    "registros": [ { "indice": 0, "...": "registro válido" } ],
    "registrosPreservados": [
      { "indice": 3, "bruto": { "...": "valor original" }, "motivos": ["data inválida"] }
    ],
    "settings": {}
  }
}
```

**Mudanças:**
- `gerarBackup()` lê o array bruto, classifica e separa: válidos em `registros`; inválidos em `registrosPreservados`, com o bruto original e os motivos.
- `validarBackup()`:
  - **v2:** valida estritamente a seção canônica (data não futura, referências, inteiros, estudo só de estudo, timestamps conforme decisão); valida a quarentena apenas estruturalmente e com limites de tamanho; não aplica regra de domínio ao bruto preservado.
  - **v1:** caminho de compatibilidade. Valida a estrutura e classifica os registros; os que não passam vão para quarentena em vez de derrubar o arquivo inteiro. Duplicatas e IDs ausentes vão para quarentena; registros válidos seguem canônicos. Retorna `avisos` com a contagem.
- `aplicarBackup()` reconstrói a ordem original usando `indice`; conflitos de índice são anexados ao final com aviso. A quarentena é preservada no storage como registros brutos, exatamente como veio.
- `Configuracoes` mostra, antes de confirmar: quantidade de válidos, de preservados e avisos de compatibilidade; oferece exportar o backup atual antes de substituir.
- `restaurarPadrao()` permanece destrutivo e continua exigindo confirmação; passa a sugerir exportação prévia.
- Nunca chamar `aplicarBackup()` antes de `validarBackup()`; falha de validação não escreve nada.
- `_key` é campo de runtime e **não** é exportada; o backup contém apenas dados persistíveis.
- Data futura na seção canônica é avaliada com `hojeLocal()` (sem UTC). `exportadoEm` permanece ISO/UTC por ser metadado.
- Timestamp vazio continua aceito no v2 até a T-04 definir a política definitiva (decisão 7).

**Dependências:** CT-01, CT-04, CT-05.

**Riscos:** mudança de formato; app antigo não lê v2. Documentar que a atualização é de mão única. Mitigação: v1 continua importável na versão nova.

**Testes:** `tests/backup.test.js` com: válido; `banca` ausente; `-1`; data `2026-02-30`; data `2099-01-01`; primitivo; `null`; ID repetido; ID ausente; campo desconhecido; settings inválido; v1 com problemas; v2 canônico inválido; round-trip completo.

**Aceite:** `lerBackup(JSON.stringify(gerarBackup()))` funciona para qualquer fixture, inclusive problemática; nenhum bruto é perdido; v2 canônico inválido é recusado com mensagem clara; v1 problemático é recuperado com aviso e quarentena.

---

### CT-10 — Exclusão segura de matéria/assunto (P0)

**Objetivo:** não derrubar a página e não deixar histórico órfão.

**Achados:** B3.

**Arquivos:**
- `src/services/materiaService.js`;
- `src/pages/Materias/Materias.jsx`.

**Mudanças:**
- `excluirMateria()` e `excluirAssunto()` usam a leitura sanitizada/classificada, nunca chamam propriedade em item bruto sem guarda.
- Bloquear exclusão se **qualquer** registro preservado referenciar a matéria diretamente **ou** qualquer assunto dela; a mensagem informa a contagem e sugere desativar.
- Para assunto, bloquear se qualquer registro referenciar o assunto, inclusive registro problemático.
- UI: desabilitar o botão de exclusão quando houver vínculo, com explicação; confirmação mostra a contagem; erros continuam em toast.
- Não apagar assuntos em cascata se houver registro órfão que os referencie.

**Dependências:** CT-01, CT-04.

**Testes:** `tests/materias.test.js` com `[null, {materiaId:'m1'}]`, primitivo, registro problemático vinculado, assunto vinculado, exclusão sem vínculo.

**Aceite:** nenhuma exceção com bruto inválido; vínculo real sempre bloqueia; exclusão sem vínculo continua funcionando.

---

### CT-11 — Regressão, documentação e portão de qualidade (P0)

**Objetivo:** fechar a T-02 com evidência reproduzível.

**Mudanças:**
- Atualizar `tests/registros.test.js` para a nova semântica (`null`, `_key`, preservação bruta).
- Criar `tests/calculos.test.js`, `tests/backup.test.js`, `tests/materias.test.js`, `tests/formatadores.test.js`.
- Manter `tests/storage.test.js` e `tests/regras.test.js` verdes.
- Rodar `npm test` e `npm run build`.
- Registrar no documento de correções as decisões aprovadas e os desvios em relação à T-02 original.
- Não alterar `PLANO-IMPLEMENTACAO.md`; as decisões ficam neste complemento.

**Aceite:** suíte completa verde; build ok; checklist manual de UX assinado; nenhum item A/M/B sem teste ou checklist correspondente.

---

## 6. Estratégia de preservação e recuperação de dados

### 6.1 Camadas

| Camada | O que guarda | Onde | Regra |
|---|---|---|---|
| 0 | Conteúdo bruto do LocalStorage | chave original + cópia `_corrompido` quando JSON é ilegível | leitura nunca sobrescreve |
| 1 | Snapshot bruto em memória | `ler(KEYS.registros)` | usado para escrita cirúrgica |
| 2 | Registro de exibição | `normalizarRegistrosLidos()` | `null` para desconhecido; nunca `0` inventado |
| 3 | Classificação | `avaliarRegistro()` | problemas por campo; válido/elegível |
| 4 | Quarentena de backup | `registrosPreservados` | bruto original + motivos |
| 5 | Cópia pré-destrutiva | exportação oferecida antes de importar/restaurar/excluir | ação explícita do usuário |

### 6.2 Matriz de cenários

| Cenário | Comportamento atual | Comportamento novo | Recuperação |
|---|---|---|---|
| Campo numérico ausente | vira `0` e some dos problemas após gravação | permanece `null` e sinalizado | editar e preencher; salvar valida |
| Número inválido/negativo | preservado, mas entra nos cálculos | preservado, sinalizado, fora dos cálculos | corrigir no Histórico |
| Número em texto (`"40"`) | convertido | convertido (coerção segura) | nenhuma ação necessária |
| Data vazia/inválida/futura | parcialmente filtrada; futura passa | problema, fora de todos os agregados | corrigir data |
| Item `null`/primitivo | vira objeto neutro na próxima escrita | permanece bruto até edição/exclusão explícita | editar (converte) ou excluir com confirmação |
| ID repetido | edição/exclusão atinge todas | `_key` separa; operação por `id` é bloqueada | reparo explícito de identificador |
| ID ausente | recebe `__sem_id_N` persistido | permanece ausente; `_key` só em memória | editar e salvar gera ID novo |
| CRUD em outro registro | regrava a lista sanitizada e normaliza/descarta vizinhos | somente a ocorrência afetada muda; demais brutos intactos | diff do array antes/depois |
| `_key` | não existe | identificador de runtime por snapshot; nunca persistido nem exportado | recarga gera novas chaves; estado antigo é invalidado |
| Matéria/assunto inexistente | sinalizado, mas entra em cálculos | sinalizado e fora dos cálculos | corrigir vínculo |
| Matéria/assunto inativo | aceito | aceito (histórico legado) | nenhuma ação; T-09 só impede novo |
| Campo desconhecido no objeto | preservado no spread | preservado na leitura e na edição | nenhuma ação |
| JSON ilegível | cópia `_corrompido` | mantido | importar backup / recuperação manual |
| Backup v1 com problemas | recusado ou perdido | importação tolerada com quarentena | revisar e corrigir no Histórico |
| Backup v2 | não existe | canônico + quarentena | revisar e corrigir no Histórico |

### 6.3 Regras de ouro

1. **Ler nunca escreve.** Nenhuma correção automática no carregamento.
2. **Escrever só o afetado.** O array é regravado, mas os valores das outras posições são os brutos originais; nenhum outro item — inclusive problemático — é normalizado, descartado ou reordenado.
3. **Correção é explícita.** Só edição, exclusão, importação ou restauração alteram dados; cada uma tem confirmação/aviso.
4. **Exclusão ambígua é proibida.** Se `id` não identifica uma única ocorrência, a operação não acontece.
5. **Backup é a última linha.** Antes de substituir ou apagar tudo, oferecer exportação do estado atual.
6. **Data local.** A regra de futuro usa a data local do usuário, nunca UTC.

---

## 7. Critérios de aceitação verificáveis

| ID | Critério | Como verificar |
|---|---|---|
| AC-01 | Nenhum agregado retorna valor negativo, `NaN` ou acima de 100% | testes de `resumir`, `porMateria`, `porBanca`, `serieTemporal` |
| AC-02 | Válido + inválido produz exatamente o resultado do válido | fixture mista em `tests/calculos.test.js` |
| AC-03 | Registro só de estudo conta em sessões/tempo e não em questões/aproveitamento | teste dedicado |
| AC-04 | Campo ausente continua ausente e nenhum outro item do array é normalizado após CRUD em outro registro | comparar JSON bruto antes/depois |
| AC-05 | Registro primitivo/null e os demais problemáticos permanecem intactos até ação explícita | diff completo do array |
| AC-06 | Edição/exclusão de duplicata afeta uma única ocorrência, inclusive após reordenação/filtro | teste com dois `dup` + reordenação |
| AC-07 | Operação por `id` ambíguo é recusada com mensagem clara | teste de serviço |
| AC-08 | `_key` não é persistida; nenhum ID sintético é gravado; ID novo é único | inspeção do storage/backup + teste de colisão |
| AC-09 | Data futura, segundo a data local, é sinalizada, excluída dos agregados/séries e recusada no backup canônico | testes de leitura, cálculo e backup |
| AC-10 | Todo backup gerado pelo app reimporta sem perda, inclusive com registros problemáticos | round-trip por fixture |
| AC-11 | Backup v1 problemático é recuperável com aviso e quarentena | teste de compatibilidade |
| AC-12 | Exclusão de matéria/assunto não lança exceção com bruto inválido e bloqueia vínculo real | `tests/materias.test.js` |
| AC-13 | Data inválida, tempo negativo e percentual impossível não parecem legítimos | testes de formatadores + checklist visual |
| AC-14 | Alerta global leva ao Histórico filtrado; linha mostra motivos e permite corrigir | checklist manual de UX/teclado |
| AC-15 | Cards, tabelas e gráficos usam a mesma base e apresentam os mesmos totais | teste de consistência + inspeção |
| AC-16 | `npm test` e `npm run build` passam | execução local/CI |
| AC-17 | CRUD em um registro não modifica, normaliza nem descarta qualquer outro item problemático do mesmo array | diff completo do array bruto antes/depois |
| AC-18 | `_key` identifica a ocorrência específica sob IDs duplicados, reordenação, filtro e atualização de UI; não é persistida | testes de snapshot/reordenação e inspeção do JSON |
| AC-19 | Validação de data futura usa a data local do usuário, sem UTC; virada de dia/fuso não altera o resultado | teste com `ref` injetado e cenário de fuso |
| AC-20 | Cada CT é implementada, testada e revisada individualmente antes da CT seguinte | checklist de revisão por CT na seção 10.1 |

---

## 8. Plano de testes automatizados

> Sem novas dependências de runtime. Os testes usam `node:test` e `localStorage` em memória, como os testes atuais. Testes de componente/UX ficam como checklist manual nesta rodada; infraestrutura de Testing Library é T-18.

| Arquivo | Cobertura |
|---|---|
| `tests/registros.test.js` (atualizar) | classificação; `null` vs `0`; só estudo; data futura local; `_key` sob duplicata/reordenação/filtro; `_key` não persistida; sem ID; primitivo; preservação bruta; diff do array; CRUD cirúrgico; ambiguidade |
| `tests/calculos.test.js` (novo) | `resumir` inválido; mistura; `ignorados`; estudo só de estudo; `porBanca`/`porMateria`; `serieTemporal` com data inválida/futura; data local e virada de dia; consistência com o conjunto válido |
| `tests/backup.test.js` (novo) | v2 válido; v2 canônico inválido; quarentena; round-trip de `-1`, data inválida, futuro local, primitivo, `null`, ID repetido/ausente; v1 legado; settings; `_key` ausente do arquivo |
| `tests/materias.test.js` (novo) | exclusão com `null`/primitivo; vínculo por matéria; vínculo por assunto; exclusão sem vínculo |
| `tests/formatadores.test.js` (novo) | `formatData`/`formatDataCurta`/`formatTempo`/`Percentual` com inválidos; `calcularErros` inválido |
| `tests/regras.test.js` (manter) | regressão das regras de formulário e fluxos existentes |
| `tests/storage.test.js` (manter) | regressão da T-01 (sincronização/loop) |

**Comandos de aceite:** `npm test` (todos os arquivos) e `npm run build`.

---

## 9. Riscos de compatibilidade e mitigação

| Risco | Impacto | Mitigação |
|---|---|---|
| `null` no lugar de `0` quebra telas/formatadores que assumem número | médio | CT-06 antes de liberar; testes de formatação; varredura por `Number(...)`, `formatTempo`, `calcularErros` |
| `sessoes` deixa de contar registros inválidos | médio | comunicar “N preservados fora dos cálculos”; atualizar testes e textos |
| Serviço de registro muda assinatura (`id` → `_key`) | alto | atualizar todos os chamadores; teste de integração de CRUD |
| Backup v2 não abre em versão antiga | médio | documentar atualização de mão única; manter v1 importável na versão nova |
| Importação v1 tolerante pode preservar lixo | baixo | quarentena explícita, contagem e aviso; nada entra em cálculos |
| CRUD em um registro normaliza/descarta outros problemáticos | alto | diff completo do array bruto em teste; escrita cirúrgica; nunca gravar a partir da lista sanitizada |
| `_key` associada à ocorrência errada após reordenação/recarga | alto | `_key` de snapshot + verificação otimista + testes de reordenação/filtro |
| Data futura em fuso diferente | baixo | `hojeLocal()` sem UTC; comparar `AAAA-MM-DD`; testes com `ref` injetado e virada de dia |
| Regra de item inativo aplicada na leitura | médio | teste garantindo que inativo **não** é problema; T-09 só no formulário/serviço de criação |
| Timestamp vazio no backup | médio | decisão explícita: v2 aceita vazio até T-04; não endurecer nesta rodada |
| Quarentena aumenta o tamanho do backup | baixo | limites de tamanho já previstos em T-12; não duplicar dados válidos |
| Concorrência entre abas durante edição | médio | verificação otimista antes da gravação; abortar com mensagem |
| Excesso de avisos visuais | baixo | resumo discreto + detalhe sob demanda; texto além de cor |

---

## 10. Ordem recomendada de implementação

### 10.1 Regra de execução incremental

As ondas agrupam dependências, mas **não autorizam execução paralela**. Cada CT deve ser implementada, testada e revisada individualmente antes de iniciar a seguinte.

Para cada CT, o portão individual é:

1. implementar somente o escopo da CT;
2. escrever/atualizar os testes da CT (red → green);
3. executar o subconjunto de testes da CT e obter verde;
4. revisar o diff, incluindo preservação do array bruto e ausência de `_key` persistida;
5. executar `npm test` e `npm run build`;
6. registrar o aceite da CT e obter autorização para a próxima.

**Nenhuma CT seguinte começa antes do aceite explícito da anterior.** Se uma CT revelar dependência não prevista, o plano deve ser ajustado antes de prosseguir.

### 10.2 Onda 1 — Integridade (P0)

1. **CT-01** — contrato único de classificação (inclui data futura).
2. **CT-04** — leitura com `null` e escrita cirúrgica.
3. **CT-05** — `_key`, unicidade e ambiguidade.
4. **Portão 1:** `tests/registros.test.js` verde; nenhum ID sintético; bruto preservado.

### 10.3 Onda 2 — Estatística consistente (P0/P1)

5. **CT-02** — estado separado (`registros` × `registrosValidos`).
6. **CT-03** — cálculos defensivos e série coerente.
7. **CT-08** — data futura no backup/série (fecha M4).
8. **Portão 2:** `tests/calculos.test.js` verde; cards/tabelas/série com os mesmos totais.

### 10.4 Onda 3 — Recuperação e exclusão (P0)

9. **CT-09** — backup v2 + v1 tolerado.
10. **CT-10** — exclusão segura de matéria/assunto.
11. **Portão 3:** `tests/backup.test.js` e `tests/materias.test.js` verdes; round-trip completo.

### 10.5 Onda 4 — Diagnóstico e apresentação (P1/P2)

12. **CT-06** — formatadores e sinais visuais.
13. **CT-07** — UX de problemas no Histórico e alerta global.
14. **Portão 4:** checklist manual de UX, teclado e acessibilidade; `npm run build`.

### 10.6 Onda 5 — Fechamento

15. **CT-11** — suíte completa, build, revisão final e registro das decisões.
16. **Portão final:** `npm test` + `npm run build` + checklist AC-01…AC-20.

**Por que essa ordem:** primeiro impede perda/ambiguidade; depois garante que os números exibidos são confiáveis; em seguida fecha a recuperação; só então investe em apresentação. A UX depende de uma classificação estável; o backup depende de leitura/escrita preservadoras.

---

## 11. Decisões aprovadas e ajustes incorporados

As **nove decisões** abaixo foram aprovadas em **2026-12-09** e estão registradas aqui como base vinculante da implementação. As **quatro exigências adicionais** (E1–E4) foram incorporadas na seção 1.1 e se aplicam a todas as CTs correspondentes.

| # | Decisão aprovada | Efeito |
|---|---|---|
| 1 | **Backup v2 com quarentena** e importação tolerada de v1 | Refina o aceite da T-04/F16 para “seção canônica inválida é recusada; bruto problemático é preservado em quarentena” |
| 2 | **`null` para desconhecido** em vez de `0` | Ausência deixa de ser convertida em valor legítimo; testes da T-02 serão atualizados |
| 3 | **Elegibilidade por métrica** e sessões apenas para registros válidos | Registro só de estudo continua válido, mas não entra em questões/aproveitamento |
| 4 | **Unicidade** como `_key` em runtime + IDs novos únicos + reparo explícito de duplicata | Sem reescrita automática de IDs existentes |
| 5 | **Data futura local** (`AAAA-MM-DD > hojeLocal()`) | Problema de leitura e item recusado na seção canônica do backup; nunca UTC |
| 6 | **Item inativo não é problema** na leitura | A restrição fica em T-09/F20 para novos registros |
| 7 | **Timestamp vazio aceito** no backup v2 até T-04 | Não endurecer nesta rodada |
| 8 | **Fluxo de UX** via estado `focoProblemas` no `App` | Sem refatorar rotas agora; T-10 pode substituir depois |
| 9 | **Local do arquivo:** manter em `C:\Users\nathan.pereira\.opencode\plan\PLANO-CORRECOES-T02.md` | Cópia para a raiz do repositório apenas no modo Build |

### 11.1 Exigências adicionais aprovadas

| ID | Exigência | Implementação | Critérios |
|---|---|---|---|
| E1 | Preservação do conteúdo bruto | CT-04: somente a ocorrência modificada muda; nenhum outro item é normalizado, descartado ou reordenado | AC-04, AC-05, AC-17 |
| E2 | Estabilidade dos identificadores | CT-05: `_key` de snapshot, não persistida; operações afetam uma ocorrência; ambiguidade bloqueada | AC-06, AC-07, AC-08, AC-18 |
| E3 | Data local | CT-01/CT-08/CT-09: `hojeLocal()` sem UTC; comparação lexical `AAAA-MM-DD` | AC-09, AC-19 |
| E4 | Implementação incremental | Seção 10.1: cada CT implementada, testada e revisada individualmente | AC-20 |

---

## 12. Encerramento

Este plano cobre os dez achados A1, A2, M1, M2, M3, M4, B1, B2, B3 e B4, preserva a arquitetura React/Vite/JavaScript/CSS/LocalStorage, não introduz backend nem banco externo e mantém `PLANO-IMPLEMENTACAO.md` intacto. As nove decisões da seção 11 e as quatro exigências adicionais (E1–E4) foram aprovadas em 2026-12-09. A T-02 só deve ser considerada aprovada quando os critérios AC-01…AC-20 estiverem verificados e cada CT tiver sido aceita individualmente conforme a seção 10.1.

**Nenhum código-fonte foi alterado nesta etapa. T-03 não foi iniciada.**
