# Design

## Context

See `proposal.md` for motivation. O canvas atual usa React Flow, restringe o
arraste da tabela ao cabeçalho, alterna `panOnDrag` pelos modos de ferramenta e
cria relações por handles ligados às colunas. Posição, tamanho e viewport são
persistidos por zona. `CrowFootEdge` também aplica cores, padrões, marcas de
cardinalidade e animação direcional; os layouts grade/estrela têm algoritmos
próprios e persistência existentes.

## Goals / Non-Goals

**Goals:**

- Tornar os gestos do canvas consistentes com o protótipo sem introduzir estado
  de ferramenta para selecionar ou mover.
- Recalcular endpoints de relações durante movimento/redimensionamento, sem
  alterar a identidade da relação nem seus dados de FK.
- Preservar autorização, edição do modelo, persistência por zona, animações,
  cores e layouts automáticos atuais.

**Non-Goals:**

- Trocar React Flow, modificar API/contrato de layout ou alterar algoritmos de
  auto-organização.
- Alterar a semântica de cardinalidade ou a direção/estilo visual das relações.

## Decisions

1. **Arbitragem de gesto no canvas, sem modos Selecionar/Mover.** Clique em
   tabela mantém/define seleção; arraste iniciado no corpo move a tabela; arraste
   iniciado no fundo move o viewport. Controles e áreas interativas internas
   continuam excluídos do arraste. O usuário `VIEWER` mantém canvas somente de
   navegação. Alternativa descartada: manter os dois botões e apenas mudar seus
   rótulos, pois isso conservaria a troca de modo que motivou a mudança.

2. **Preservar navegação existente e remover apenas pan temporário por Ctrl
   pressionado.** Roda sem modificador move verticalmente, `Shift` move na
   horizontal e `Ctrl` aplica zoom em torno do cursor, com Ctrl prevalecendo.
   Arrastar o fundo é o gesto de pan. A lógica já existente de wheel/zoom deve
   ser reutilizada; controles internos e listas roláveis mantêm seu
   comportamento.

3. **Pontos de conexão como geometria visual, não identidade de domínio.**
   Cada tabela fornece pelo menos três posições candidatas igualmente
   distribuídas em cada lado. Os endpoints de cada relação selecionam um par
   determinístico entre essas posições, favorecendo direção externa e menor
   percurso ortogonal; desempates seguem uma ordem fixa de lados e índices.
   Durante arraste/redimensionamento, recalcular o par e a rota a cada mudança
   de posição. Os pontos permanecem invisíveis em repouso e aparecem apenas
   durante a manipulação. A relação continua identificada pela FK e pelo
   metadado atuais; não criar nem remover colunas ao recalcular o desenho.
   Alternativa descartada: fixar cada endpoint a uma posição arbitrária do
   retângulo, pois isso pode produzir rotas longas ou atravessar a própria
   tabela.

4. **Manter o renderer de relações como dono da aparência semântica.** Atualizar
   a geometria do traçado/endpoints sem remover as classes e dados que
   `CrowFootEdge` usa para cores, padrões direcionais, cardinalidades, exclusão
   e animação. Respeitar `prefers-reduced-motion`. A seleção continua vindo do
   estado compartilhado e mantém os realces de tabela/arestas.

5. **Conexão por clique reutiliza o fluxo existente de edição.** O modo de
   relação recebe primeiro a tabela destino e depois a origem, traduzindo essa
   ordem para a direção FK usada pelo modelo. A confirmação existente continua
   responsável por criar/reutilizar a coluna, validar colisões e salvar uma vez.
   O fluxo de arrastar conexão e o modo `1:n` permanecem compatíveis.

6. **Auto-organização e persistência ficam isoladas.** Manter chamadas atuais de
   `layoutGrid`, `layoutStar`, ajuste à tela e gravação por zona. O movimento
   manual salva posição/tamanho pelo mesmo caminho atual; pan e zoom continuam
   salvando viewport sem alterar o modelo. Nenhuma migração de dados é
   necessária.

## Risks / Trade-offs

- [Handles invisíveis podem deixar de ser medidos pelo React Flow] → Mantê-los
  montados e mensuráveis com visibilidade visual separada; atualizar internals
  após resize e alterações de posição.
- [Atualizar endpoints a cada movimento pode elevar o custo em diagramas
  grandes] → Limitar recálculo às relações incidentes nas tabelas movidas,
  agrupar atualizações por frame e cobrir modelos grandes em testes.
- [Cliques em ações internas podem iniciar movimento por engano] → Marcar
  controles como áreas não arrastáveis e testar edição, seleção de coluna,
  menus, redimensionamento e arraste em diferentes pontos do card.
- [Roteamento novo pode afetar leitura dos marcadores de cardinalidade] →
  Preservar direção e orientação dos marcadores em relação aos handles e
  adicionar testes de geometria para os quatro lados.

## Migration Plan

Mudança apenas no cliente, sem migração de banco ou alteração do contrato
persistido; posições, dimensões, zoom e layouts existentes continuam válidos.
Aplicar gradualmente: primeiro lógica de gestos e seleção, depois handles e
roteamento, então integração do modo de relacionamento e testes. Para rollback,
reverter os componentes do canvas mantendo intactos os documentos de layout e
os dados do modelo.
