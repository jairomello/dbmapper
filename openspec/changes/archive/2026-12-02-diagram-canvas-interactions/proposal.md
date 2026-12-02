# Proposal

## Why

O diagrama real exige alternar entre modos explícitos de seleção e movimentação, enquanto o protótipo permite selecionar, mover e navegar com gestos diretos. Unificar essas interações deve tornar a edição do modelo mais fluida sem perder a leitura das relações nem os recursos atuais de organização.

## What Changes

- Substituir os botões `Selecionar` e `Mover` por gestos diretos: clique seleciona, arraste em uma tabela a move e arraste no fundo navega pelo canvas.
- Adotar navegação por roda: roda move verticalmente, `Shift` + roda move horizontalmente e `Ctrl` + roda aplica zoom ao redor do cursor.
- Mostrar alças de redimensionamento na tabela selecionada e pontos de conexão durante o arraste; recalcular as conexões para mantê-las presas às tabelas.
- Permitir iniciar a criação de relacionamento pela ferramenta de conexão e selecionar as tabelas de destino e origem, preservando a criação de chave estrangeira e as regras atuais.
- Manter a seleção sincronizada, o cancelamento com `Esc`, a exclusão com confirmação, as cores e animações direcionais das relações, além dos layouts automáticos em grade e estrela.

Non-goals: alterar o modelo de dados, a API de persistência de layout, o algoritmo de auto-organização, a semântica das relações ou a apresentação visual das animações e cores.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `diagram-canvas`: substituir os modos explícitos por gestos diretos e especificar navegação, alças e pontos de conexão durante o arraste.
- `diagram-editing`: permitir criar relações selecionando destino e origem no canvas, mantendo a criação automática de chave estrangeira.

## Impact

`apps/web/src/components/DiagramCanvas.tsx`, `apps/web/src/diagram/TableNode.tsx`, componentes/estilos das relações e testes de UI/E2E. Sem alterações de API, banco de dados, persistência de layout ou dependências. Os algoritmos de grade/estrela e estilos/animações existentes serão preservados.
