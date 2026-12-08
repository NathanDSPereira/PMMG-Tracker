# PMMG Tracker 1.0

Registro e acompanhamento de estudos para o concurso de Soldado da PMMG 2027, desenvolvido a partir do documento
funcional e técnico do projeto (`pmmg-tracker.md`). Ferramenta independente, sem vínculo oficial com a PMMG.

## Como usar

- **Sem instalar nada:** abra `dist-standalone/PMMG Tracker.html` no navegador.
- **Desenvolvimento (Node 20.19 ou superior):** `npm install` e depois `npm run dev`.
- **Publicação:** `npm run build` gera a pasta `dist/`.
- **Testes das regras de negócio:** `npm test`.
- **Regerar o arquivo único:** `npm run standalone`.

Os dados ficam no LocalStorage do navegador usado. Cada endereço (arquivo local, `localhost`, site publicado) tem
seus próprios dados: use Configurações → Exportar/Importar backup para transferi-los.

## Estrutura (seção 8.2 do documento)

`src/components` (layout, common, dashboard, forms, charts), `src/pages`, `src/services` (único acesso ao
armazenamento), `src/hooks`, `src/utils` (cálculos e validações), `src/data`, `src/styles`.

## Diferenças em relação ao documento

| Item | Documento | Implementado | Como ajustar |
|---|---|---|---|
| Gráficos | Recharts | Componentes SVG/HTML próprios | Substituir `src/components/charts` |
| Ícones | Lucide React | Mesmos ícones Lucide, via `react-icons` | Alterar `src/components/common/icons.js` |
| Vite | Ambiente de desenvolvimento | Configurado, ainda não executado | `npm install && npm run dev` |

Recharts, Lucide React e Vite não estavam disponíveis no ambiente em que o sistema foi construído.

## Decisões onde o documento permitia mais de uma leitura

- **Questões:** a seção 5.2 exige total maior que zero e a 6.6 permite estudo sem questões. A opção "Apenas estudo"
  atende à 6.6 e exige tempo maior que zero.
- **Datas futuras** são recusadas.
- **Matéria ou assunto com registros** não pode ser excluído, apenas desativado.
- **"Restaurar os dados"** (5.7): importar um backup recupera os dados; há também "Restaurar dados iniciais".
- **Maior dificuldade:** assunto abaixo de 70%, com pelo menos 10 questões.
- **Cores de aproveitamento:** verde a partir de 70%, amarelo de 50% a 69%, vermelho abaixo de 50%.
- **Backup** aparece como futuro na seção 2.2, mas é exigido nas seções 5.7 e 11; foi incluído.
