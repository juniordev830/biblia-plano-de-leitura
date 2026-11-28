# Engenharia reversa e estudo — Plano de leitura bíblica

## Objetivo e fluxo

Calendário de leitura bíblica, progresso e backup local. plan.ts distribui os capítulos do cânon. dates.ts trata os dias e backup.ts valida o estado importado antes de App.tsx substituí-lo.

**Tecnologias identificadas** · TypeScript, React, Vite, Node.js.

**Revisão de referência** · `2e8c03adb245`.

## Mapa do código

| Caminho | Papel de leitura | Símbolos selecionados |
| --- | --- | --- |
| [src/App.tsx](../src/App.tsx) | Implementação | `App`, `updatePlan`, `chooseDay`, `toggleReading`, `exportData`, `importData` |
| [src/backup.ts](../src/backup.ts) | Implementação | `validateBackupSize`, `validateBackupText`, `isValidDate`, `validateState`, `serializeBackup`, `parseLocalState`, `parseBackup` |
| [src/canon.ts](../src/canon.ts) | Implementação | — |
| [src/dates.ts](../src/dates.ts) | Implementação | `dateKey`, `addDays`, `parseCalendarDay`, `monthOffset`, `monthDays`, `part` |
| [src/main.tsx](../src/main.tsx) | Ponto de leitura para entrada ou composição | — |
| [src/plan.ts](../src/plan.ts) | Implementação | `makePlan`, `summarize` |
| [src/storage.ts](../src/storage.ts) | Implementação | `useLocalState`, `replaceState` |
| [vite.config.ts](../vite.config.ts) | Implementação | — |
| [index.html](../index.html) | Marcação ou estilos da interface | — |
| [src/style.css](../src/style.css) | Marcação ou estilos da interface | — |

## Configuração e referências

Ambiente e dependências: [package.json](../package.json).

## Roteiro de estudo e desenvolvimento

1. Comece pelo fluxo descrito acima e localize seus pontos de entrada no mapa. Acompanhe uma entrada válida até a transformação ou a resposta.
2. Abra um teste relacionado ao fluxo e descreva qual regra ele protege. Compare o tratamento esperado para entradas válidas, inválidas e nos limites.
3. Ao adicionar uma regra, determine qual módulo controla o dado e cubra o caso nesse nível. Em seguida, confira o efeito no comando, na API ou na interface de entrada.

**Pergunta de entrevista**

Como provar que o último capítulo é coberto exatamente uma vez para cada duração?

## Testes versionados

Arquivos para começar a leitura dos cenários de teste: [tests/backup.test.ts](../tests/backup.test.ts), [tests/plan.test.ts](../tests/plan.test.ts).

Os comandos e versões de runtime usados no CI ficam em [.github/workflows/ci.yml](../.github/workflows/ci.yml).

[Voltar ao README](../README.md).
