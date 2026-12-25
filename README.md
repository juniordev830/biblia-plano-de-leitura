# Plano de leitura bíblica

**Navegação** · [Como executar](#como-executar) · [Exemplo de uso](#exemplo-de-uso) · [Limitações](#limitações) · [Código e estudo](docs/ENGENHARIA_REVERSA.md)

Planos de 30, 90, 180 e 365 dias distribuídos pelos 1.189 capítulos; calendário, progresso, histórico e notas locais.

Você também pode usar **Baixar backup** para salvar seus planos, marcações e anotações em JSON e **Restaurar backup** para recuperá-los em outro navegador ou dispositivo. O aplicativo valida backups JSON de até 32 MB. A restauração pede confirmação e publica os dados depois que o armazenamento local aceita a gravação. Guarde o arquivo em lugar seguro: ele pode conter anotações pessoais, e não existe sincronização automática na nuvem.

## Como executar

Requisitos: Node.js 24 e npm.

```bash
npm ci
npm run dev
```

Abra o endereço local informado pelo Vite. Para conferir o projeto:

```bash
npm test
npm run build
```

## Exemplo de uso

Selecione um prazo e uma data. Marque os dias concluídos e anote observações por capítulo. Use **Primeiro dia do plano** no calendário para voltar ao início do plano atual, mesmo quando estiver visualizando outro mês. O atalho não muda as marcações nem as anotações.

Se houver dias atrasados, use **Atraso mais antigo** no calendário para voltar
ao primeiro dia pendente anterior a hoje, sem marcar a leitura. Veja a
[especificação](docs/specs/atalho-atraso-mais-antigo.md).

O botão **Próxima leitura** pula os dias já concluídos após a data selecionada
e leva o foco ao painel de leitura. Se não houver outro dia pendente, fica
indisponível. No painel de leitura, **Dia anterior** e **Dia seguinte**
seguem a ordem do plano, inclusive por dias já concluídos. Esses botões
não mudam o progresso nem as anotações.

Em **Anotações salvas**, escolha um capítulo e clique em **Abrir anotação**
para voltar ao trecho no plano atual e editar a nota, sem marcar a leitura.

No **Histórico de leituras**, selecione **Mês da conclusão** para ver apenas as leituras feitas naquele mês, mesmo que estivessem planejadas para outro. Use **Ordem das conclusões** para começar pelas mais antigas. O filtro e a ordenação não alteram o progresso nem o backup.

## Limitações

Marca a leitura por dia completo, sem acompanhamento individual de cada capítulo. Cada plano possui histórico próprio no navegador.
O armazenamento é local: limpar os dados do navegador pode apagar o progresso. Exporte um backup antes de trocar de dispositivo ou limpar o navegador.

## Arquitetura e fontes

A interface usa React e TypeScript, com Vite para desenvolvimento e build. A lógica do domínio e a validação dos backups ficam em módulos de `src/`, separados da interface, e os testes em `tests/`. Os planos e anotações são salvos no armazenamento local do navegador.

<!-- mapa-arquitetura: referencia-2026-12-17 -->
```mermaid
flowchart TD
    subgraph MAPA["Fluxo do projeto"]
        subgraph UI["Interface no navegador"]
            app("Calendário, progresso e notas<br/>src/App.tsx")
        end
        subgraph REGRAS["Regras do plano"]
            plan("Dias, capítulos e progresso<br/>src/plan.ts")
            canon("Índice de livros e capítulos<br/>src/canon.ts")
            dates("Datas do calendário<br/>src/dates.ts")
        end
        subgraph LOCAL["Persistência no navegador"]
            storage("Leitura e gravação do estado<br/>src/storage.ts")
            guard("Exclusão mútua Web Locks e comparação<br/>src/save-guard.ts")
            disk("Armazenamento local<br/>localStorage · leitura-v1")
        end
        subgraph ARQUIVO["Portabilidade"]
            backup("Validação e serialização do JSON<br/>src/backup.ts")
        end

        app -->|"monta o plano e calcula o progresso"| plan
        app -->|"navega por dia e mês"| dates
        plan -->|"distribui capítulos"| canon
        plan -->|"calcula datas"| dates
        app -->|"carrega e atualiza o estado"| storage
        storage -->|"compara antes de salvar"| guard
        storage <-->|"lê e grava"| disk
        app -.->|"importa ou exporta sob pedido"| backup
    end
    classDef ui fill:#dcecfb,stroke:#587b9a,color:#172c42
    classDef regras fill:#ddf2e6,stroke:#498467,color:#193b2c
    classDef local fill:#fbe8d7,stroke:#a07146,color:#462d1a
    classDef arquivo fill:#f7dfe8,stroke:#9b6280,color:#43243a
    class app ui
    class plan,canon,dates regras
    class storage,guard,disk local
    class backup arquivo
    style UI fill:#f0f7fd,stroke:#587b9a,color:#172c42,rx:12,ry:12
    style REGRAS fill:#eff8f2,stroke:#498467,color:#193b2c,rx:12,ry:12
    style LOCAL fill:#fff4e8,stroke:#a07146,color:#462d1a,rx:12,ry:12
    style ARQUIVO fill:#fdf1f5,stroke:#9b6280,color:#43243a,rx:12,ry:12
    style MAPA fill:#e4e8fb,stroke:#9b8cba,color:#232642,rx:14,ry:14
```

No código: [interface](src/App.tsx), [plano](src/plan.ts), [índice de capítulos](src/canon.ts),
[calendário](src/dates.ts), [armazenamento](src/storage.ts), [proteção entre abas](src/save-guard.ts)
e [backup JSON](src/backup.ts). O backup validado só substitui o estado depois de confirmação
e gravação local bem-sucedida.

As fontes e licenças estão em [docs/FONTES.md](docs/FONTES.md). A licença do código está em [LICENSE](LICENSE). O fluxo em `.github/workflows/ci.yml` executa testes e build em pushes e pull requests.

O painel mostra quantos capítulos foram lidos. O percentual só chega a 100% depois que todos os capítulos do plano forem concluídos.

## Código e roteiro de estudo

Como provar que o último capítulo é coberto exatamente uma vez para cada duração? O [guia de engenharia reversa](docs/ENGENHARIA_REVERSA.md) reúne o mapa dos módulos e uma pergunta técnica baseada no projeto.

Mantido por [João Junior](https://github.com/juniordev830).

Evite editar em duas abas ao mesmo tempo. Se o aplicativo detectar que os
dados locais mudaram desde que uma aba foi aberta, ele preserva a gravação
existente e interrompe a gravação automática naquela aba. Se você tiver
alterações não salvas, use **Baixar backup** antes de recarregar.

## Distribuição fonte 1.0.0

Escopo: planejador de leitura individual e local, sem textos de traduções,
contas, sincronização ou servidor de dados. Use Chromium atualizado em
localhost ou HTTPS: a gravação exige Web Locks, que serializa a comparação e
gravação de dados entre abas cooperantes desta versão na mesma origem.
Navegadores sem esse recurso não gravam automaticamente; baixe o backup
antes de fechar. Abas de versões antigas devem ser encerradas na atualização.
Fechar a página durante uma gravação pendente pode perder a alteração local.
A restauração validada aguarda o bloqueio e a gravação antes de substituir
o estado exibido. Não redirecione nem compartilhe backups pessoais.

A distribuição contém somente fontes, documentação, testes e dependências
declaradas no lockfile, não node_modules nem dados privados. O build inclui
avisos MIT de React, React DOM, Scheduler e do projeto, além do OFL da fonte
DM Sans na pasta dist/licenses. Os 66 nomes de livros e contagens de capítulos
são dados estruturais; nenhum texto de tradução bíblica está embutido.

```sh
npm ci
npm test
npm run build
npx --no-install playwright-core install chromium
npm run test:browser
python tools/package.py plano-leitura-1.0.0.zip
python tools/package.py
```

O último comando compara dois ZIPs e executa instalação, testes e navegador
na extração temporária, depois compara dois builds. O teste de navegador
usa anotações fictícias, confirma o bloqueio de concorrência, progresso,
backup e restauração, quatro larguras de tela e mediana de cinco recargas
(sem prometer SLA). Para retornar à versão anterior, guarde um backup e
o pacote anterior; a chave local leitura-v1 e o backup v1 não mudaram.
