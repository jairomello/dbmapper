# Proposal

## Why

As arestas do diagrama real usam curvas e oferecem um botão `×` no meio da linha,
ao contrário do protótipo, que usa segmentos ortogonais e um ponto de ajuste da
dobra. Isso dificulta controlar o caminho e não oferece a seleção da relação
pelo próprio traçado para removê-la pelo teclado.

## What Changes

- Renderizar relações com segmentos horizontais/verticais e cantos sem curvas,
  mantendo pontos de conexão, marcadores de cardinalidade e estilos direcionais.
- Permitir selecionar uma aresta, realçar sua linha e arrastar um ponto quadrado
  para ajustar a posição da dobra.
- Remover o botão `×` da aresta; `Delete` sobre uma aresta selecionada inicia o
  fluxo existente de confirmação e exclusão.
- Persistir os ajustes de dobra por zona no layout do diagrama, sem alterar o
  modelo semântico ou o contrato de exportação JSON.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `diagram-canvas`: definir rota ortogonal, seleção/ajuste de arestas e exclusão por teclado.
- `diagram-layout`: persistir e restaurar ajustes de dobra por zona.
- `diagram-editing`: excluir relacionamento selecionado pelo canvas usando `Delete` e confirmação.

## Impact

Afeta o renderer de arestas e o canvas em `apps/web`, o documento/endpoints de
layout e seus testes. Não altera o modelo de domínio nem APIs de edição do modelo.

Non-goals: mudar cardinalidades, semântica FK, cores/animações direcionais ou
algoritmos de posicionamento automático.
