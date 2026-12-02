# Tasks

## 1. Gestos diretos do canvas

- [x] 1.1 Remover o estado e os botões `Selecionar`/`Mover`; habilitar arraste do corpo da tabela, pan no fundo e preservar controles internos, verificando por testes de componente que clique seleciona, arraste move/pan e `VIEWER` não altera layout.
- [x] 1.2 Consolidar navegação por roda e atalhos `Esc`/`Delete`, verificando zoom centrado no cursor, prioridade de Ctrl sobre Shift, cancelamento e confirmação de exclusão nos testes do canvas.
- [x] 1.3 Atualizar cursor, acessibilidade e estados de interação do canvas sem modo pressionado, verificando labels/estados em testes de componente e interação de teclado.

## 2. Pontos e roteamento de relações

- [x] 2.1 Implementar cálculo determinístico de pelo menos três pontos por lado e seleção do par/rota mais adequado, verificando empates, orientação e distâncias em testes unitários de geometria.
- [x] 2.2 Integrar os pontos ao render das tabelas e arestas; mostrá-los apenas durante mover/redimensionar e recalcular edges incidentes, verificando em teste que as pontas continuam presas antes, durante e após o gesto.
- [x] 2.3 Preservar marcadores de cardinalidade, cores, padrões, animações direcionais e `prefers-reduced-motion`, verificando os contratos existentes de `CrowFootEdge` e casos de rota nos testes de componente.
- [x] 2.4 Garantir que excluir tabela não deixa edge órfã e atualizar testes de remoção/relacionamentos para confirmar sincronização do modelo e do canvas.

## 3. Criação de relação por clique

- [x] 3.1 Adaptar o modo de conexão para receber primeiro destino e depois origem, encaminhando a escolha ao fluxo atual de confirmação, verificando a direção FK e o pré-preenchimento da coluna em testes de componente.
- [x] 3.2 Cobrir reutilização de coluna FK, colisão, cancelamento e salvamento único no fluxo novo, verificando que drag-connect e modo `1:n` continuam funcionando nos testes de edição.

## 4. Compatibilidade dos recursos do diagrama

- [x] 4.1 Confirmar que mover/redimensionar continua persistindo posição e tamanho por zona, sem alterar pan/zoom ou dados do modelo; verificar com testes de layout e zonas.
- [x] 4.2 Confirmar que organização automática em grade/estrela, ajuste à tela, foco, seleção sincronizada e exportações permanecem disponíveis e inalterados; verificar nos testes de `DiagramCanvas`.
- [x] 4.3 Atualizar o fluxo E2E para mover tabela pelo corpo, pan pelo fundo, criar relação destino→origem e validar persistência/estilos, verificando com `bun run test:e2e`.

## 5. Validate

- [x] 5.1 Executar `bun run --cwd apps/web test` e `bun run --cwd apps/web typecheck`; corrigir regressões introduzidas pela mudança.
- [x] 5.2 Executar `bun run check` e `bun run test:e2e`; confirmar que qualidade geral e fluxo visual completo passam.

## 6. Archive

- [ ] 6.1 Após implementação e revisão, arquivar a mudança com `openspec archive diagram-canvas-interactions` e verificar que os deltas foram incorporados às specs principais.
