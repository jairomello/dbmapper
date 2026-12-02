# Proposal

## Why

O diagrama real precisa representar relacionamentos em que uma tabela referencia a si mesma sem sobrepor setas ou dificultar a leitura. O protótipo validou um fluxo de criação e uma organização visual que devem ser especificados antes de serem transpostos para o canvas React Flow.

## What Changes

- Permitir criar auto-relacionamento pela ferramenta de conexão, com confirmação e nome editável da nova coluna FK.
- Roteiar múltiplos auto-relacionamentos em trilhas ortogonais ordenadas, com pontas escalonadas junto à coluna referenciada.
- Manter arestas selecionáveis, editáveis pela alça, excluíveis e legíveis em rotas horizontais ou verticais.
- Persistir o relacionamento e a coluna criada em uma única operação do modelo.
- Non-goals: alterar o layout automático geral, adicionar novos tipos de cardinalidade ou portar o protótipo como código de produção.

## Capabilities

### New Capabilities
- `diagram-self-relationships`: criação, apresentação, edição e exclusão de auto-relacionamentos no diagrama.

### Modified Capabilities
- _None._

## Impact

Afeta o canvas React Flow em `apps/web/src/components/DiagramCanvas.tsx`, o componente de aresta `apps/web/src/diagram/CrowFootEdge.tsx`, a geometria em `apps/web/src/diagram/connectionGeometry.ts`, os comandos/modelo de edição e testes de diagrama. Não requer mudança de API se o contrato atual já aceitar uma relação cuja tabela de origem e destino seja a mesma.
