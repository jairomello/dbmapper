import { describe, expect, test } from 'bun:test'
import { sampleDatabase, tableByName } from '../test/fixtures'
import {
  buildPositions,
  buildZonePositions,
  createDiagramEdges,
  createDiagramNodes,
  DIAGRAM_NODE_WIDTH,
  diagramMatches,
  gridPosition,
  tableMatchKey,
  columnMatchKey,
} from './layout'

describe('diagram layout', () => {
  test('atribui posições em grade e preserva posições salvas por nome', () => {
    const database = sampleDatabase()
    database.tables.push({
      name: 'produto',
      description: '',
      business_terms: [],
      reviewed: false,
      status: 'UNCHANGED',
      relationships: { parents: [], children: [] },
      columns: [],
    })

    const positions = buildPositions(database, { cliente: { x: 400, y: 120 } })

    expect(positions.cliente).toEqual({ x: 400, y: 120 })
    expect(positions.pedido).toEqual(gridPosition(1))
    expect(positions.produto).toEqual(gridPosition(2))
  })

  test('constrói posições apenas dos membros da zona', () => {
    const positions = buildZonePositions(['pedido', 'cliente'], { cliente: { x: 10, y: 20 } })

    expect(positions).toEqual({ pedido: gridPosition(0), cliente: { x: 10, y: 20 } })
    expect(positions.fantasma).toBeUndefined()
  })

  test('ignora entradas órfãs do layout salvo', () => {
    const database = sampleDatabase()
    const positions = buildPositions(database, { fantasma: { x: 999, y: 999 } })

    expect(Object.keys(positions).sort()).toEqual(['cliente', 'pedido'])
    expect(positions.fantasma).toBeUndefined()
  })

  test('cria um card por tabela não removida com colunas em ordem do modelo', () => {
    const database = sampleDatabase()
    database.tables.push({
      name: 'legado',
      description: '',
      business_terms: [],
      reviewed: false,
      status: 'REMOVED',
      relationships: { parents: [], children: [] },
      columns: [],
    })

    const nodes = createDiagramNodes({
      database,
      positions: buildPositions(database),
      selection: { type: 'column', table: 'pedido', column: 'cliente_id' },
      matches: diagramMatches(database, ''),
      query: '',
      draggable: true,
      onSelect: () => undefined,
    })

    expect(nodes).toHaveLength(2)
    expect(nodes.map((node) => node.id).sort()).toEqual(['cliente', 'pedido'])
    expect(nodes.find((node) => node.id === 'pedido')?.data.table.columns.map((column) => column.name)).toEqual([
      'id',
      'cliente_id',
    ])
    expect(nodes.find((node) => node.id === 'pedido')?.data.active).toBe(true)
    expect(nodes.find((node) => node.id === 'pedido')?.data.activeColumn).toBe('cliente_id')
  })

  test('aplica tamanho salvo por tabela e usa o padrão quando ausente', () => {
    const database = sampleDatabase()
    const nodes = createDiagramNodes({
      database,
      positions: { cliente: { x: 0, y: 0, width: 420, height: 520 }, pedido: { x: 300, y: 0 } },
      selection: { type: 'database' },
      matches: new Set(),
      query: '',
      draggable: true,
      onSelect: () => undefined,
    })

    const cliente = nodes.find((node) => node.id === 'cliente')
    const pedido = nodes.find((node) => node.id === 'pedido')
    expect(cliente?.width).toBe(420)
    expect(cliente?.height).toBe(520)
    expect(cliente?.style).toEqual({ width: 420, height: 520 })
    expect(pedido?.width).toBe(DIAGRAM_NODE_WIDTH)
    expect(pedido?.height).toBeGreaterThan(0)
  })

  test('mantém os handles de tabelas com muitas colunas dentro dos limites do card redimensionado', () => {
    const database = sampleDatabase()
    const pedido = tableByName(database, 'pedido')
    pedido.columns = [
      ...pedido.columns.filter((column) => column.name !== 'cliente_id'),
      ...Array.from({ length: 120 }, (_, index) => ({
        ...pedido.columns[0],
        name: `campo_${index}`,
      })),
      pedido.columns.find((column) => column.name === 'cliente_id')!,
    ]
    const nodes = createDiagramNodes({
      database,
      positions: { cliente: { x: 0, y: 0 }, pedido: { x: 400, y: 0, width: 460, height: 520 } },
      selection: { type: 'database' },
      matches: new Set(),
      query: '',
      draggable: true,
      onSelect: () => undefined,
    })
    const node = nodes.find((candidate) => candidate.id === 'pedido')

    expect(node).toBeDefined()
    for (const handle of node?.handles ?? []) {
      expect(handle.x).toBeGreaterThanOrEqual(0)
      expect(handle.x! + handle.width!).toBeLessThanOrEqual(node!.width!)
      expect(handle.y).toBeGreaterThanOrEqual(0)
      expect(handle.y! + handle.height!).toBeLessThanOrEqual(node!.height!)
    }
    expect(node?.handles?.find((handle) => handle.id === 'col:cliente_id' && handle.type === 'source')?.y).toBeLessThan(
      520,
    )
    expect(node?.handles?.filter((handle) => handle.id?.startsWith('anchor:'))).toHaveLength(24)
  })

  test('cria uma aresta crow foot por relacionamento existente', () => {
    const database = sampleDatabase()
    const edges = createDiagramEdges(database)

    expect(edges).toHaveLength(1)
    expect(edges[0]).toMatchObject({
      source: 'pedido',
      target: 'cliente',
      sourceHandle: 'col:cliente_id',
      targetHandle: 'col:id',
      type: 'crowsfoot',
    })
    expect(edges[0].data?.constraintName).toBe('fk_pedido_cliente')
  })

  test('gera auto-aresta com handles FK e PK da mesma tabela e rank pela ordem da FK', () => {
    const database = sampleDatabase()
    const pedido = tableByName(database, 'pedido')
    pedido.columns.push({ ...pedido.columns[0], name: 'gestor_id', primary_key: false, foreign_key: true })
    pedido.relationships.parents.push({
      table: 'pedido',
      local_columns: ['gestor_id'],
      referenced_columns: ['id'],
      constraint_name: 'fk_pedido_gestor',
      description: '',
      reviewed: false,
    })
    const edge = createDiagramEdges(database, {
      nodeRects: {
        pedido: { x: 100, y: 100, width: 220, height: 180 },
        cliente: { x: 500, y: 100, width: 220, height: 180 },
      },
    }).find((candidate) => candidate.data?.selfLoop)

    expect(edge).toMatchObject({
      source: 'pedido',
      target: 'pedido',
      sourceHandle: 'col:gestor_id',
      targetHandle: 'self-target:col:id',
      data: { selfLoop: true, selfLoopRank: 0, selfLoopCount: 1 },
    })
  })

  test('escolhe handles visuais conforme a geometria sem alterar a identidade FK', () => {
    const database = sampleDatabase()
    const nodeRects = {
        pedido: { x: 0, y: 0, width: 200, height: 120 },
        cliente: { x: 360, y: 0, width: 200, height: 120 },
      }
    const edges = createDiagramEdges(database, { nodeRects })

    expect(edges[0]).toMatchObject({
      source: 'pedido',
      target: 'cliente',
      sourceHandle: 'anchor:right:1',
      targetHandle: 'anchor:left:1',
    })
    expect(edges[0].data?.localColumns).toEqual(['cliente_id'])
    expect(edges[0].data?.constraintName).toBe('fk_pedido_cliente')

    const movedEdges = createDiagramEdges(database, {
      nodeRects: {
        pedido: { x: 360, y: 240, width: 200, height: 120 },
        cliente: nodeRects.cliente,
      },
    })
    expect(movedEdges[0].id).toBe(edges[0].id)
    expect(movedEdges[0]).toMatchObject({
      sourceHandle: 'anchor:top:1',
      targetHandle: 'anchor:bottom:1',
    })
  })

  test('associa ajustes apenas à chave da aresta presente no diagrama', () => {
    const database = sampleDatabase()
    const edge = createDiagramEdges(database)[0]
    const bends = {
      [edge.id]: { axis: 'x' as const, coordinate: 455 },
      relacionamento_obsoleto: { axis: 'y' as const, coordinate: 999 },
    }

    const [current] = createDiagramEdges(database, {
      edgeBends: bends,
      selectedEdgeId: edge.id,
    })
    expect(current.data?.selected).toBe(true)
    expect(current.data?.edgeBend).toEqual({ axis: 'x', coordinate: 455 })

    const [withoutCurrentBend] = createDiagramEdges(database, {
      edgeBends: { relacionamento_obsoleto: { axis: 'y', coordinate: 999 } },
    })
    expect(withoutCurrentBend.data?.edgeBend).toBeUndefined()
  })

  test('não cria aresta para relacionamento que aponta para tabela removida ou ausente', () => {
    const database = sampleDatabase()
    tableByName(database, 'pedido').relationships.parents[0].table = 'inexistente'

    expect(createDiagramEdges(database)).toHaveLength(0)
  })

  test('busca destaca tabela e coluna sem alterar o conjunto de nós', () => {
    const database = sampleDatabase()
    const matches = diagramMatches(database, 'cliente')

    expect(matches.has(tableMatchKey('cliente'))).toBe(true)
    expect(matches.has(columnMatchKey('pedido', 'cliente_id'))).toBe(true)
    expect(matches.has(tableMatchKey('pedido'))).toBe(false)

    const nodes = createDiagramNodes({
      database,
      positions: buildPositions(database),
      selection: { type: 'database' },
      matches,
      query: 'cliente',
      draggable: true,
      onSelect: () => undefined,
    })

    expect(nodes).toHaveLength(2)
    expect(nodes.find((node) => node.id === 'cliente')?.data.tableMatch).toBe(true)
    expect(nodes.find((node) => node.id === 'pedido')?.data.columnMatches).toEqual(['cliente_id'])
  })

  test('marca ênfase outgoing, incoming e none por nome de tabela selecionada', () => {
    const database = sampleDatabase()
    database.tables.push({
      name: 'nota',
      description: '',
      business_terms: [],
      reviewed: false,
      status: 'UNCHANGED',
      relationships: {
        parents: [
          {
            table: 'pedido',
            local_columns: ['pedido_id'],
            referenced_columns: ['id'],
            constraint_name: 'fk_nota_pedido',
            description: '',
            reviewed: false,
          },
        ],
        children: [],
      },
      columns: [
        {
          name: 'id',
          type: 'serial',
          primary_key: true,
          foreign_key: false,
          description: '',
          business_terms: [],
          reviewed: false,
          status: 'UNCHANGED',
        },
        {
          name: 'pedido_id',
          type: 'int',
          primary_key: false,
          foreign_key: true,
          description: '',
          business_terms: [],
          reviewed: false,
          status: 'UNCHANGED',
        },
      ],
    })
    database.tables.push({
      name: 'config',
      description: '',
      business_terms: [],
      reviewed: false,
      status: 'UNCHANGED',
      relationships: { parents: [], children: [] },
      columns: [],
    })

    const selected = createDiagramEdges(database, { selectedTable: 'pedido' })
    const outgoing = selected.find((edge) => edge.source === 'pedido' && edge.target === 'cliente')
    const incoming = selected.find((edge) => edge.source === 'nota' && edge.target === 'pedido')

    expect(outgoing?.data?.emphasis).toBe('outgoing')
    expect(outgoing?.data?.muted).toBe(false)
    expect(incoming?.data?.emphasis).toBe('incoming')
    expect(incoming?.data?.muted).toBe(false)

    const none = createDiagramEdges(database)
    expect(none.every((edge) => edge.data?.emphasis === 'none' && edge.data?.muted === false)).toBe(true)

    const unrelated = createDiagramEdges(database, { selectedTable: 'config' })
    expect(unrelated.every((edge) => edge.data?.emphasis === 'none' && edge.data?.muted === true)).toBe(true)
  })

  test('realça o card selecionado, marca incidentes e esmaece as demais tabelas', () => {
    const database = sampleDatabase()
    database.tables.push({
      name: 'config',
      description: '',
      business_terms: [],
      reviewed: false,
      status: 'UNCHANGED',
      relationships: { parents: [], children: [] },
      columns: [],
    })

    const nodes = createDiagramNodes({
      database,
      positions: buildPositions(database),
      selection: { type: 'table', table: 'pedido' },
      matches: diagramMatches(database, ''),
      query: '',
      draggable: true,
      onSelect: () => undefined,
    })

    expect(nodes.find((node) => node.id === 'pedido')).toMatchObject({
      className: 'diagram-node--selected',
      data: { emphasis: 'selected' },
    })
    expect(nodes.find((node) => node.id === 'cliente')).toMatchObject({
      className: 'diagram-node--incident',
      data: { emphasis: 'incident' },
    })
    expect(nodes.find((node) => node.id === 'config')).toMatchObject({
      className: 'diagram-node--muted',
      data: { emphasis: 'muted' },
    })
  })
})
