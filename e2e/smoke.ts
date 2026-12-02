import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from 'playwright'

const root = fileURLToPath(new URL('..', import.meta.url))
const apiPort = Number(process.env.E2E_API_PORT ?? 3310)
const webPort = Number(process.env.E2E_WEB_PORT ?? 5373)
const adminEmail = 'admin@e2e.local'
const adminPassword = 'e2e-admin-password'
const exampleSqlPath = join(root, 'legacy', 'example.sql')

const workDir = await mkdtemp(join(tmpdir(), 'dbmapper-e2e-'))
const databasePath = join(workDir, 'smoke.db')

const env = {
  ...process.env,
  PORT: String(apiPort),
  DATABASE_URL: databasePath,
  DBMAPPER_ADMIN_EMAIL: adminEmail,
  DBMAPPER_ADMIN_PASSWORD: adminPassword,
  DBMAPPER_LLM_PROVIDER: 'fake',
  JWT_SECRET: 'dbmapper-e2e-secret',
  NODE_ENV: 'development',
}

async function openProjectMenu(page: Page): Promise<void> {
  const menu = page.getByRole('menu', { name: 'Ações do projeto' })
  if (!(await menu.isVisible().catch(() => false))) {
    await page.getByTestId('project-actions-menu').click()
  }
  await menu.waitFor()
}

function reviewedColumnCount(label: string): number {
  const match = label.match(/·\s*(\d+)\/(\d+)\s*campos/)
  if (!match) throw new Error(`Não foi possível ler a cobertura revisada: ${label}`)
  return Number(match[1])
}

function runOnce(cmd: string[]): void {
  const result = Bun.spawnSync({ cmd, cwd: root, env, stdout: 'inherit', stderr: 'inherit' })
  if (result.exitCode !== 0) {
    throw new Error(`Comando falhou (${result.exitCode}): ${cmd.join(' ')}`)
  }
}

async function waitForOk(url: string, label: string, timeoutMs = 30000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  let lastError: unknown = null

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) return
      lastError = new Error(`${url} respondeu ${response.status}`)
    } catch (error) {
      lastError = error
    }
    await Bun.sleep(250)
  }

  throw new Error(`Tempo esgotado esperando ${label} em ${url}: ${String(lastError)}`)
}

async function waitUntil(predicate: () => boolean, label: string, timeoutMs = 10000): Promise<void> {
  const deadline = Date.now() + timeoutMs

  while (Date.now() < deadline) {
    if (predicate()) return
    await Bun.sleep(50)
  }

  throw new Error(`Tempo esgotado esperando ${label}.`)
}

async function waitForDdlScript(page: Page, predicate: (script: string) => boolean, label: string): Promise<string> {
  const deadline = Date.now() + 15000
  let script = ''

  while (Date.now() < deadline) {
    script = await page
      .getByTestId('ddl-script-preview')
      .inputValue()
      .catch(() => '')
    if (predicate(script)) return script
    await Bun.sleep(100)
  }

  throw new Error(`Tempo esgotado esperando ${label}. Script atual: ${JSON.stringify(script)}`)
}

interface PersistedColumn {
  name: string
  foreign_key: boolean
}

interface PersistedRelationship {
  table: string
  local_columns: string[]
}

interface PersistedTable {
  name: string
  columns: PersistedColumn[]
  relationships: { parents: PersistedRelationship[] }
}

interface PersistedProject {
  database: { tables: PersistedTable[] }
}

async function waitForModelSave(page: Page): Promise<void> {
  const response = await page.waitForResponse(
    (candidate) => {
      if (candidate.request().method() !== 'PUT') return false
      return /^\/api\/projects\/[^/]+$/.test(new URL(candidate.url()).pathname)
    },
    { timeout: 15000 },
  )
  if (!response.ok()) throw new Error(`PUT do modelo falhou (${response.status()}).`)
}

async function waitForDiagramSave(page: Page): Promise<void> {
  const response = await page.waitForResponse(
    (candidate) => {
      if (candidate.request().method() !== 'PUT') return false
      return /^\/api\/projects\/[^/]+\/diagram$/.test(new URL(candidate.url()).pathname)
    },
    { timeout: 15000 },
  )
  if (!response.ok()) throw new Error(`PUT do diagrama falhou (${response.status()}).`)
}

async function readPersistedProject(page: Page, projectId: string): Promise<PersistedProject> {
  return page.evaluate(async (id) => {
    const response = await fetch(`/api/projects/${id}`)
    if (!response.ok) throw new Error(`GET /api/projects/${id} falhou (${response.status}).`)
    return (await response.json()) as PersistedProject
  }, projectId)
}

function persistedTable(project: PersistedProject, name: string): PersistedTable {
  const table = project.database.tables.find((candidate) => candidate.name === name)
  if (!table) throw new Error(`A tabela ${name} não está no modelo persistido.`)
  return table
}

interface PersistedDiagramLayout {
  layouts: Array<{
    zoneName: string
    positions: Record<string, { x: number; y: number }>
    edgeBends?: Record<string, { axis: 'x' | 'y'; coordinate: number }>
    zoom: number
    viewport: { x: number; y: number }
  }>
}

async function readPersistedDiagram(page: Page, projectId: string): Promise<PersistedDiagramLayout> {
  return page.evaluate(async (id) => {
    const response = await fetch(`/api/projects/${id}/diagram`)
    if (!response.ok) throw new Error(`GET /api/projects/${id}/diagram falhou (${response.status}).`)
    return (await response.json()) as PersistedDiagramLayout
  }, projectId)
}

async function diagramNodeClass(page: Page, table: string): Promise<string> {
  return page.evaluate((name) => {
    const card = document.querySelector(`[data-testid="diagram-node-${name}"]`)
    return card?.closest('.react-flow__node')?.getAttribute('class') ?? ''
  }, table)
}

runOnce(['bun', 'run', '--cwd', 'apps/api', 'db:seed'])

const api = Bun.spawn(['bun', 'run', '--cwd', 'apps/api', 'start'], {
  cwd: root,
  env,
  stdout: 'inherit',
  stderr: 'inherit',
})
const web = Bun.spawn(['bun', 'run', '--cwd', 'apps/web', 'dev', '--', '--port', String(webPort), '--strictPort'], {
  cwd: root,
  env,
  stdout: 'inherit',
  stderr: 'inherit',
})

let browser: Awaited<ReturnType<typeof chromium.launch>> | null = null

try {
  await waitForOk(`http://localhost:${apiPort}/health`, 'a API')
  await waitForOk(`http://localhost:${webPort}/`, 'o servidor web')

  browser = await chromium.launch()
  const page = await browser.newPage({ acceptDownloads: true })
  page.setDefaultTimeout(20000)

  const generateRequests: Array<{ scope?: string; tableId?: string }> = []
  page.on('request', (request) => {
    if (request.method() !== 'POST' || !request.url().endsWith('/agent/suggestions')) return
    try {
      generateRequests.push(JSON.parse(request.postData() ?? '{}') as { scope?: string; tableId?: string })
    } catch {
      generateRequests.push({})
    }
  })

  await page.goto(`http://localhost:${webPort}/login`)
  await page.getByLabel('E-mail').fill(adminEmail)
  await page.getByLabel('Senha').fill(adminPassword)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.getByRole('heading', { name: 'Seus projetos' }).waitFor()

  await page.getByRole('button', { name: 'Novo projeto' }).first().click()
  await page.getByLabel('Importar arquivo .sql').setInputFiles(exampleSqlPath)
  await page.getByRole('textbox', { name: 'Nome do projeto' }).fill('Smoke E2E')
  await page.getByRole('button', { name: 'Criar projeto' }).click()

  await page.getByTestId('table-row-users').waitFor()
  await page.waitForURL(/\/project\/[^/]+$/)
  await page.getByTestId('column-row-users-username').click()
  await page.getByRole('textbox', { name: 'Descrição' }).fill('Nome de exibição do usuário')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await page.getByText('Alterações salvas.').waitFor()
  await page.getByRole('button', { name: 'Aprovar Descrição' }).click()
  await page.getByRole('button', { name: 'Reabrir Revisão' }).waitFor()

  const reviewedBefore = reviewedColumnCount((await page.getByTestId('coverage-reviewed').textContent()) ?? '')

  await page.getByRole('button', { name: 'Sugestões IA' }).click()
  const agentPanel = page.getByRole('dialog', { name: 'Sugestões IA' })
  await agentPanel.getByRole('button', { name: 'Sugerir descrições' }).first().click()
  const scopeDialog = page.getByRole('dialog', { name: 'Sugerir descrições' })
  await scopeDialog.getByLabel('Projeto inteiro').check()
  await scopeDialog.getByRole('button', { name: 'Gerar sugestões' }).click()
  await waitUntil(() => generateRequests.length >= 1, 'a geração do projeto inteiro')
  if (generateRequests[0]?.scope !== 'project') {
    throw new Error(`Escopo inesperado na primeira geração: ${String(generateRequests[0]?.scope)}`)
  }

  const emailSuggestion = page.getByTestId('suggestion-row-users-email')
  await emailSuggestion.waitFor({ timeout: 30000 })
  await emailSuggestion.getByRole('button', { name: 'Aplicar' }).click()
  await emailSuggestion.waitFor({ state: 'detached', timeout: 20000 })
  await agentPanel.getByRole('button', { name: 'Fechar' }).click()

  await page.getByTestId('column-row-users-email').click()
  await page.waitForFunction(() => {
    const textarea = document.querySelector<HTMLTextAreaElement>('textarea')
    return Boolean(textarea && textarea.value.trim().length > 0)
  })
  await page.getByRole('button', { name: 'Aprovar Descrição' }).click()
  await page.getByRole('button', { name: 'Reabrir Revisão' }).waitFor()

  const reviewedAfter = reviewedColumnCount((await page.getByTestId('coverage-reviewed').textContent()) ?? '')
  if (reviewedAfter <= reviewedBefore) {
    throw new Error(`A cobertura revisada não refletiu a sugestão aplicada (${reviewedBefore} -> ${reviewedAfter}).`)
  }

  await page.getByRole('button', { name: 'Sugestões IA' }).click()
  const tableScopePanel = page.getByRole('dialog', { name: 'Sugestões IA' })
  await tableScopePanel.getByRole('button', { name: 'Sugerir descrições' }).first().click()
  const tableScopeDialog = page.getByRole('dialog', { name: 'Sugerir descrições' })
  await tableScopeDialog.getByLabel(/Esta tabela/).check()
  await tableScopeDialog.getByRole('button', { name: 'Gerar sugestões' }).click()
  await tableScopeDialog.waitFor({ state: 'detached', timeout: 20000 })
  await waitUntil(() => generateRequests.length >= 2, 'a geração do escopo de tabela')

  const tableRequest = generateRequests[1]
  if (tableRequest?.scope !== 'table' || !tableRequest.tableId) {
    throw new Error(`A geração por tabela não enviou scope=table com tableId (${JSON.stringify(tableRequest)}).`)
  }
  await tableScopePanel.getByRole('button', { name: 'Fechar' }).click()

  await page.getByTestId('database-row').click()
  await page.getByTestId('view-diagram').click()
  const usersCard = page.getByTestId('diagram-node-users')
  await usersCard.waitFor()
  await page.waitForTimeout(800)

  const dragSurface = usersCard.getByTestId('diagram-column-users-id')
  const cardBox = await dragSurface.boundingBox()
  if (!cardBox) throw new Error('O corpo do card users não está visível para arraste.')

  const layoutSaved = page.waitForResponse(
    (response) => response.request().method() === 'PUT' && response.url().includes('/diagram'),
    { timeout: 15000 },
  )
  const startX = cardBox.x + cardBox.width / 2
  const startY = cardBox.y + cardBox.height / 2
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + 160, startY + 100, { steps: 12 })
  await page.mouse.up()
  await layoutSaved

  await page.getByRole('button', { name: 'Zoom In' }).click()
  await page.waitForTimeout(1200)

  const projectId = new URL(page.url()).pathname.split('/').pop()
  if (!projectId) throw new Error('Não foi possível identificar o projeto no diagrama.')

  const beforePan = await readPersistedDiagram(page, projectId)
  const beforePanLayout = beforePan.layouts.find((layout) => layout.zoneName === 'Principal') ?? beforePan.layouts[0]
  if (!beforePanLayout) throw new Error('O layout salvo não contém zona para validar o pan.')
  const canvasBox = await page.getByTestId('diagram-canvas').boundingBox()
  if (!canvasBox) throw new Error('O canvas não está visível para validar o pan pelo fundo.')
  const panStart = await page.evaluate((box) => {
    const candidates = [
      { x: box.x + box.width * 0.9, y: box.y + box.height * 0.82 },
      { x: box.x + box.width * 0.88, y: box.y + box.height * 0.18 },
      { x: box.x + box.width * 0.12, y: box.y + box.height * 0.82 },
    ]
    const nodes = [...document.querySelectorAll<HTMLElement>('.react-flow__node')]
    return candidates.find((point) =>
      nodes.every((node) => {
        const rect = node.getBoundingClientRect()
        return point.x < rect.left - 24 || point.x > rect.right + 24 || point.y < rect.top - 24 || point.y > rect.bottom + 24
      }),
    ) ?? null
  }, canvasBox)
  if (!panStart) throw new Error('Não foi encontrado um ponto vazio do canvas para testar pan.')
  const panSaved = waitForDiagramSave(page)
  await page.mouse.move(panStart.x, panStart.y)
  await page.mouse.down()
  await page.mouse.move(panStart.x + 90, panStart.y + 100, { steps: 8 })
  await page.mouse.up()
  await panSaved
  const pannedLayout = await readPersistedDiagram(page, projectId)
  const pannedZone = pannedLayout.layouts.find((layout) => layout.zoneName === 'Principal') ?? pannedLayout.layouts[0]
  if (
    !pannedZone ||
    (Math.abs(pannedZone.viewport.x - beforePanLayout.viewport.x) < 20 &&
      Math.abs(pannedZone.viewport.y - beforePanLayout.viewport.y) < 20)
  ) {
    throw new Error('Arrastar o fundo não alterou/persistiu o pan do viewport.')
  }
  const fitAfterPan = waitForDiagramSave(page)
  await page.getByTestId('diagram-fit-view').click()
  await fitAfterPan

  const savedLayout = await page.evaluate(async (id) => {
    const response = await fetch(`/api/projects/${id}/diagram`)
    return (await response.json()) as {
      zones: Array<{ name: string; tabOrder: number; members: string[] }>
      layouts: Array<{
        zoneName: string
        positions: Record<string, { x: number; y: number }>
        zoom: number
        viewport: { x: number; y: number }
      }>
    }
  }, projectId)

  const savedZone = savedLayout.layouts.find((layout) => layout.zoneName === 'Principal') ?? savedLayout.layouts[0]
  if (!savedZone) throw new Error('O layout salvo não contém nenhuma zona.')
  const savedUsers = savedZone.positions.users
  if (!savedUsers) throw new Error('O layout salvo não contém a posição do card users.')
  if (Math.abs(savedUsers.x - 80) < 40 && Math.abs(savedUsers.y - 80) < 40) {
    throw new Error('O arraste do card users não foi persistido no layout.')
  }
  if (Math.abs(savedZone.zoom - 1) < 0.01) throw new Error('O zoom do diagrama não foi persistido no layout.')

  await page.reload()
  await page.getByTestId('table-row-users').waitFor()
  await page.getByTestId('view-diagram').click()
  await page.getByTestId('diagram-node-users').waitFor()
  await page.waitForTimeout(1000)

  const restored = await page.evaluate(() => {
    const node = document.querySelector('[data-testid="rf__node-users"]')
    const viewport = document.querySelector('.react-flow__viewport')
    const translate = node instanceof HTMLElement ? node.style.transform.match(/-?[\d.]+/g) : null
    const scale = viewport instanceof HTMLElement ? viewport.style.transform.match(/scale\(([\d.]+)\)/) : null
    return {
      x: translate ? Number(translate[0]) : Number.NaN,
      y: translate ? Number(translate[1]) : Number.NaN,
      zoom: scale ? Number(scale[1]) : Number.NaN,
    }
  })

  if (Math.abs(restored.x - savedUsers.x) > 3 || Math.abs(restored.y - savedUsers.y) > 3) {
    throw new Error(
      `A posição do card users não foi preservada após recarregar (${savedUsers.x},${savedUsers.y} -> ${restored.x},${restored.y}).`,
    )
  }
  if (Math.abs(restored.zoom - savedZone.zoom) > 0.02) {
    throw new Error(`O zoom do diagrama não foi preservado após recarregar (${savedZone.zoom} -> ${restored.zoom}).`)
  }

  await openProjectMenu(page)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar JSON' }).click()
  const download = await downloadPromise
  const exportedPath = await download.path()
  if (!exportedPath) throw new Error('O download do JSON exportado não gerou arquivo.')

  const exported = JSON.parse(await readFile(exportedPath, 'utf8')) as {
    database: {
      name: string
      tables: Array<{
        name: string
        columns: Array<{ name: string; description: string; reviewed: boolean }>
      }>
    }
  }

  const users = exported.database.tables.find((table) => table.name === 'users')
  const username = users?.columns.find((column) => column.name === 'username')
  if (!username) throw new Error('A coluna users.username não está no JSON exportado.')
  if (username.description !== 'Nome de exibição do usuário') {
    throw new Error(`Descrição não persistida no export: ${username.description}`)
  }
  if (username.reviewed !== true) throw new Error('A revisão aprovada não foi preservada no export.')

  const viewerMethods: string[] = []
  const trackViewerRequest = (request: import('playwright').Request) => {
    viewerMethods.push(request.method())
  }

  page.on('request', trackViewerRequest)
  await page.getByTestId('workspace-viewer-link').click()
  await page.waitForURL(/\/viewer\/[^/]+$/)
  await page.getByTestId('table-row-users').waitFor()
  await page.locator('[aria-label="Detalhe somente leitura"]').waitFor()
  page.off('request', trackViewerRequest)

  const viewerBody = (await page.locator('body').textContent()) ?? ''
  if (!viewerBody.includes('users')) throw new Error('O viewer read-only não renderizou a tabela users.')

  const mutationControls = await page
    .getByRole('button', { name: /Salvar|Aprovar|Reabrir|Importar|Atualizar modelo|Sugestões IA/i })
    .count()
  if (mutationControls > 0) {
    throw new Error(`O viewer read-only expôs ${mutationControls} controle(s) de mutação.`)
  }

  const nonGet = viewerMethods.filter((method) => method.toUpperCase() !== 'GET')
  if (nonGet.length > 0) {
    throw new Error(`O viewer emitiu método(s) não-GET: ${nonGet.join(', ')}.`)
  }

  await page.goto(`http://localhost:${webPort}/project/${projectId}`)
  await page.getByTestId('table-row-users').waitFor()
  await page.getByTestId('view-diagram').click()
  await page.getByTestId('diagram-node-users').waitFor()

  const createTable = waitForModelSave(page)
  const createTableLayout = waitForDiagramSave(page)
  await page.getByTestId('diagram-add-table').click()
  await createTable
  await createTableLayout
  await page.getByTestId('diagram-node-nova_tabela').waitFor()
  await page.getByTestId('diagram-column-nova_tabela-id').waitFor()

  await page.getByTestId('diagram-relationship-mode').click()
  await page.getByLabel('Escolher tabela users para relacionamento').evaluate((button) =>
    (button as HTMLButtonElement).click(),
  )
  await page.getByText('Destino users. Clique na tabela de origem.').waitFor()
  await page.getByLabel('Escolher tabela nova_tabela para relacionamento').evaluate((button) =>
    (button as HTMLButtonElement).click(),
  )

  const relationshipDialog = page.getByRole('dialog', { name: 'Novo relacionamento' })
  await relationshipDialog.waitFor()
  const fkInput = relationshipDialog.getByLabel('Nome da coluna estrangeira')
  const suggestedFk = await fkInput.inputValue()
  if (suggestedFk !== 'users_id') {
    throw new Error(`Nome padrão da coluna FK inesperado: ${suggestedFk}.`)
  }
  if (!(await relationshipDialog.getByLabel('Criar coluna estrangeira').isChecked())) {
    throw new Error('A criação da coluna estrangeira não veio pré-marcada.')
  }

  const createRelationship = waitForModelSave(page)
  await relationshipDialog.getByRole('button', { name: 'Criar relacionamento' }).click()
  await createRelationship
  await page.getByTestId('diagram-column-nova_tabela-users_id').waitFor()

  const relationshipGeometry = await page.evaluate(() => {
    const edge = document.querySelector<SVGPathElement>('.react-flow__edge-path')
    const source = document.querySelector<HTMLElement>('[data-testid="diagram-node-nova_tabela"]')
    const target = document.querySelector<HTMLElement>('[data-testid="diagram-node-users"]')
    if (!edge || !source || !target) return null
    const edgeRect = edge.getBoundingClientRect()
    const sourceRect = source.getBoundingClientRect()
    const targetRect = target.getBoundingClientRect()
    return {
      left: edgeRect.left,
      right: edgeRect.right,
      top: edgeRect.top,
      bottom: edgeRect.bottom,
      minLeft: Math.min(sourceRect.left, targetRect.left),
      maxRight: Math.max(sourceRect.right, targetRect.right),
      minTop: Math.min(sourceRect.top, targetRect.top),
      maxBottom: Math.max(sourceRect.bottom, targetRect.bottom),
    }
  })
  if (!relationshipGeometry) throw new Error('A aresta do relacionamento não foi renderizada.')
  if (
    relationshipGeometry.left < relationshipGeometry.minLeft - 300 ||
    relationshipGeometry.right > relationshipGeometry.maxRight + 300 ||
    relationshipGeometry.top < relationshipGeometry.minTop - 300 ||
    relationshipGeometry.bottom > relationshipGeometry.maxBottom + 300
  ) {
    throw new Error(`A aresta do relacionamento ficou fora da área das tabelas: ${JSON.stringify(relationshipGeometry)}.`)
  }
  const fkToggle = page.getByTestId('diagram-foreign-toggle-nova_tabela')
  await fkToggle.waitFor()
  if ((await fkToggle.getAttribute('aria-expanded')) !== 'false') {
    throw new Error('A seção Chaves estrangeiras não iniciou recolhida.')
  }
  await fkToggle.click()
  await page.getByText(/users \(users_id\)/).waitFor()

  const assertRelationshipAttached = async () => {
    const attached = await page.evaluate(() => {
      const edge = document.querySelector<SVGPathElement>('.react-flow__edge-path')
      const source = document.querySelector<HTMLElement>('[data-testid="diagram-node-nova_tabela"]')
      const target = document.querySelector<HTMLElement>('[data-testid="diagram-node-users"]')
      if (!edge || !source || !target || !edge.getScreenCTM()) return null
      const matrix = edge.getScreenCTM()
      if (!matrix) return null
      const length = edge.getTotalLength()
      const toScreen = (point: DOMPoint) => {
        const svgPoint = edge.ownerSVGElement?.createSVGPoint()
        if (!svgPoint) return null
        svgPoint.x = point.x
        svgPoint.y = point.y
        return svgPoint.matrixTransform(matrix)
      }
      const first = toScreen(edge.getPointAtLength(0))
      const last = toScreen(edge.getPointAtLength(length))
      if (!first || !last) return null
      const distanceToBorder = (point: { x: number; y: number }, element: Element) => {
        const rect = element.getBoundingClientRect()
        const withinX = point.x >= rect.left - 2 && point.x <= rect.right + 2
        const withinY = point.y >= rect.top - 2 && point.y <= rect.bottom + 2
        const distances = []
        if (withinX) distances.push(Math.abs(point.y - rect.top), Math.abs(point.y - rect.bottom))
        if (withinY) distances.push(Math.abs(point.x - rect.left), Math.abs(point.x - rect.right))
        return distances.length ? Math.min(...distances) : Number.POSITIVE_INFINITY
      }
      return {
        sourceDistance: distanceToBorder(first, source),
        targetDistance: distanceToBorder(last, target),
      }
    })
    if (!attached || attached.sourceDistance > 10 || attached.targetDistance > 10) {
      throw new Error(`A aresta se soltou dos pontos do card: ${JSON.stringify(attached)}.`)
    }
  }
  await assertRelationshipAttached()
  await page.getByTestId('diagram-node-nova_tabela').click()
  const resizeHandle = page.locator('.react-flow__resize-control.handle.bottom.right').last()
  await resizeHandle.waitFor()
  const resizeBox = await resizeHandle.boundingBox()
  if (!resizeBox) throw new Error('Handle de redimensionamento não está visível.')
  await page.mouse.move(resizeBox.x + resizeBox.width / 2, resizeBox.y + resizeBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(resizeBox.x + 160, resizeBox.y + 220, { steps: 10 })
  await page.mouse.up()
  await assertRelationshipAttached()
  const resizedHeader = page.getByTestId('diagram-node-nova_tabela').locator('.diagram-drag-handle')
  const resizedHeaderBox = await resizedHeader.boundingBox()
  if (!resizedHeaderBox) throw new Error('Cabeçalho da tabela redimensionada não está visível.')
  await page.mouse.move(resizedHeaderBox.x + 40, resizedHeaderBox.y + 18)
  await page.mouse.down()
  await page.mouse.move(resizedHeaderBox.x + 100, resizedHeaderBox.y + 78, { steps: 8 })
  await page.mouse.up()
  await assertRelationshipAttached()

  const afterRelationship = persistedTable(await readPersistedProject(page, projectId), 'nova_tabela')
  const autoColumn = afterRelationship.columns.find((column) => column.name === 'users_id')
  if (!autoColumn?.foreign_key) {
    throw new Error('A coluna FK users_id não foi persistida como chave estrangeira.')
  }
  if (
    !afterRelationship.relationships.parents.some(
      (relationship) => relationship.table === 'users' && relationship.local_columns.includes('users_id'),
    )
  ) {
    throw new Error('O relacionamento nova_tabela → users não foi persistido.')
  }

  const undoRelationship = waitForModelSave(page)
  await page.getByTestId('diagram-undo').click()
  await undoRelationship
  await page.getByTestId('diagram-column-nova_tabela-users_id').waitFor({ state: 'detached' })

  const afterUndo = persistedTable(await readPersistedProject(page, projectId), 'nova_tabela')
  if (afterUndo.columns.some((column) => column.name === 'users_id')) {
    throw new Error('O undo não removeu a coluna FK criada pelo relacionamento.')
  }
  if (afterUndo.relationships.parents.length > 0) {
    throw new Error('O undo não removeu o relacionamento criado no canvas.')
  }

  await page.reload()
  await page.getByTestId('table-row-nova_tabela').waitFor()
  await page.getByTestId('view-diagram').click()
  await page.getByTestId('diagram-node-nova_tabela').waitFor()

  const persisted = persistedTable(await readPersistedProject(page, projectId), 'nova_tabela')
  if (!persisted.columns.some((column) => column.name === 'id')) {
    throw new Error('A tabela criada no canvas perdeu a coluna id após recarregar.')
  }
  if (persisted.columns.some((column) => column.name === 'users_id')) {
    throw new Error('A coluna FK removida pelo undo reapareceu após recarregar.')
  }
  if (persisted.relationships.parents.length > 0) {
    throw new Error('O relacionamento removido pelo undo reapareceu após recarregar.')
  }

  const zoneSave = waitForDiagramSave(page)
  await page.getByTestId('diagram-zone-add').click()
  await page.getByLabel('Nome da zona').fill('Geografia')
  await page.getByTestId('diagram-zone-create').click()
  await page.getByTestId('diagram-zone-tab-Geografia').waitFor()
  await zoneSave

  const dragIntoSave = waitForDiagramSave(page)
  await page
    .getByTestId('table-row-products')
    .dragTo(page.getByTestId('diagram-canvas'), { targetPosition: { x: 520, y: 360 } })
  await dragIntoSave
  await page.getByTestId('diagram-node-products').waitFor()

  const afterDragLayout = await page.evaluate(async (id) => {
    const response = await fetch(`/api/projects/${id}/diagram`)
    return (await response.json()) as {
      zones: Array<{ name: string; tabOrder: number; members: string[] }>
      layouts: Array<{ zoneName: string; positions: Record<string, { x: number; y: number }> }>
    }
  }, projectId)
  const geografia = afterDragLayout.zones.find((zone) => zone.name === 'Geografia')
  const principalAfterDrag = afterDragLayout.zones.find((zone) => zone.name === 'Principal')
  if (!geografia?.members.includes('products')) {
    throw new Error('A tabela products não foi arrastada para a zona Geografia.')
  }
  if (!principalAfterDrag?.members.includes('products')) {
    throw new Error('A tabela products saiu da zona Principal ao ser adicionada a Geografia.')
  }
  if (!afterDragLayout.layouts.find((layout) => layout.zoneName === 'Geografia')?.positions.products) {
    throw new Error('A posição da tabela products não foi persistida na zona Geografia.')
  }

  const removeSave = waitForDiagramSave(page)
  await page.getByTestId('diagram-node-products').click({ button: 'right' })
  await page.getByTestId('canvas-menu-remove-from-diagram').click()
  const removeDialog = page.getByRole('dialog', { name: 'Remover desta aba' })
  await removeDialog.waitFor()
  await removeDialog.getByRole('button', { name: 'Remover' }).click()
  await removeSave
  await page.getByTestId('diagram-node-products').waitFor({ state: 'detached' })
  await page.getByTestId('table-row-products').waitFor()
  await page.getByTestId('table-outside-products').waitFor({ state: 'detached' })

  const afterRemoveLayout = await page.evaluate(async (id) => {
    const response = await fetch(`/api/projects/${id}/diagram`)
    return (await response.json()) as { zones: Array<{ name: string; members: string[] }> }
  }, projectId)
  if (afterRemoveLayout.zones.some((zone) => zone.name === 'Geografia' && zone.members.includes('products'))) {
    throw new Error('A tabela products continuou na zona Geografia após ser removida da aba.')
  }
  if (!afterRemoveLayout.zones.some((zone) => zone.name === 'Principal' && zone.members.includes('products'))) {
    throw new Error('A tabela products saiu da zona Principal ao ser removida de Geografia.')
  }
  persistedTable(await readPersistedProject(page, projectId), 'products')

  await page.getByTestId('table-row-users').click()
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="diagram-zone-tab-Principal"]')?.getAttribute('aria-selected') === 'true',
  )
  await page.getByTestId('diagram-node-users').waitFor()

  const offboardingSave = waitForDiagramSave(page)
  await page.getByTestId('diagram-zone-add').click()
  await page.getByLabel('Nome da zona').fill('Offboarding')
  await page.getByTestId('diagram-zone-create').click()
  await page.getByTestId('diagram-zone-tab-Offboarding').waitFor()
  await offboardingSave

  const offboardingModelSave = waitForModelSave(page)
  const offboardingLayoutSave = waitForDiagramSave(page)
  await page.getByTestId('diagram-add-table').click()
  await offboardingModelSave
  await offboardingLayoutSave
  const newZoneCard = page.getByTestId('diagram-node-nova_tabela_2')
  await newZoneCard.waitFor()
  if ((await page.getByTestId('diagram-zone-tab-Offboarding').getAttribute('aria-selected')) !== 'true') {
    throw new Error('A criação da tabela trocou a zona ativa.')
  }
  await page.keyboard.press('Escape')
  await page.getByTestId('diagram-editor-panel').waitFor({ state: 'detached' })
  if ((await newZoneCard.getAttribute('data-active')) !== 'false') {
    throw new Error('Escape não limpou a seleção da tabela recém-criada.')
  }
  await page.getByTestId('diagram-relationship-mode').waitFor()
  await page.getByTestId('diagram-zoom-in').click()

  await page.getByLabel('Editar tabela nova_tabela_2').click()
  const tableDialog = page.getByRole('dialog', { name: 'Editar tabela' })
  await tableDialog.getByLabel('Nome da tabela').fill('offboarding_novo')
  const renameSave = waitForModelSave(page)
  await tableDialog.getByRole('button', { name: 'Salvar tabela' }).click()
  await renameSave
  await page.getByTestId('diagram-node-offboarding_novo').waitFor()

  const movedLayoutSave = waitForDiagramSave(page)
  const newHeader = page.getByTestId('diagram-node-offboarding_novo').locator('.diagram-drag-handle')
  const newHeaderBox = await newHeader.boundingBox()
  if (!newHeaderBox) throw new Error('Cabeçalho da nova tabela não está visível para arraste.')
  await page.mouse.move(newHeaderBox.x + newHeaderBox.width / 2, newHeaderBox.y + newHeaderBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(newHeaderBox.x + newHeaderBox.width / 2 + 100, newHeaderBox.y + newHeaderBox.height / 2 + 80, {
    steps: 8,
  })
  await page.mouse.up()
  await movedLayoutSave
  await page.getByTestId('diagram-zone-tab-Principal').click()
  await page.getByTestId('table-row-users').click()
  await page.getByTestId('diagram-node-users').waitFor()

  let exportWrites = 0
  const trackExportWrites = (request: import('playwright').Request) => {
    if (request.method() === 'PUT' && request.url().includes('/diagram')) exportWrites += 1
  }
  page.on('request', trackExportWrites)

  const pngDownload = page.waitForEvent('download', { timeout: 60000 })
  await page.getByTestId('diagram-export-png').click()
  const png = await pngDownload
  if (!png.suggestedFilename().endsWith('.png')) {
    throw new Error(`O export PNG gerou um arquivo inesperado: ${png.suggestedFilename()}.`)
  }
  if (!(await png.path())) throw new Error('O export PNG não gerou arquivo.')

  const svgDownload = page.waitForEvent('download', { timeout: 60000 })
  await page.getByTestId('diagram-export-svg').click()
  const svg = await svgDownload
  if (!svg.suggestedFilename().endsWith('.svg')) {
    throw new Error(`O export SVG gerou um arquivo inesperado: ${svg.suggestedFilename()}.`)
  }
  if (!(await svg.path())) throw new Error('O export SVG não gerou arquivo.')
  page.off('request', trackExportWrites)
  if (exportWrites > 0) {
    throw new Error('O export do diagrama emitiu requisição de save.')
  }

  await openProjectMenu(page)
  await page.getByTestId('workspace-ddl-button').click()
  const ddlDialog = page.getByRole('dialog', { name: 'Gerar SQL' })
  await ddlDialog.waitFor()

  const createDdlResponse = page.waitForResponse(
    (candidate) =>
      candidate.request().method() === 'GET' &&
      /^\/api\/projects\/[^/]+\/ddl$/.test(new URL(candidate.url()).pathname) &&
      new URL(candidate.url()).searchParams.get('mode') === 'create',
  )
  await ddlDialog.getByRole('button', { name: 'Gerar script' }).click()
  const createDdl = await createDdlResponse
  if (!createDdl.ok()) throw new Error(`Geração do script completo falhou (${createDdl.status()}).`)

  const createScript = await waitForDdlScript(
    page,
    (script) => script.includes('CREATE TABLE "users"') && script.includes('CREATE TABLE "products"'),
    'o script completo (Postgres)',
  )
  if (!createScript.includes('"username" VARCHAR(50)')) {
    throw new Error(`O script completo não trouxe users.username com o tipo do SQL importado: ${createScript}`)
  }

  await ddlDialog.getByRole('button', { name: 'Fechar' }).click()
  await ddlDialog.waitFor({ state: 'detached' })

  const updateColumn = waitForModelSave(page)
  await page.getByRole('button', { name: 'Editar coluna users.username' }).click()
  const columnDialog = page.getByRole('dialog', { name: 'Editar coluna' })
  await columnDialog.waitFor()
  await columnDialog.getByLabel('Tipo / tamanho').fill('varchar(120)')
  await columnDialog.getByRole('button', { name: 'Salvar coluna' }).click()
  await updateColumn
  await columnDialog.waitFor({ state: 'detached' })

  await openProjectMenu(page)
  await page.getByTestId('workspace-ddl-button').click()
  const migrationDialog = page.getByRole('dialog', { name: 'Gerar SQL' })
  await migrationDialog.waitFor()
  await migrationDialog.getByLabel('Modo').selectOption('migration')

  const migrationResponse = page.waitForResponse(
    (candidate) =>
      candidate.request().method() === 'GET' &&
      /^\/api\/projects\/[^/]+\/ddl$/.test(new URL(candidate.url()).pathname) &&
      new URL(candidate.url()).searchParams.get('mode') === 'migration',
  )
  await migrationDialog.getByRole('button', { name: 'Gerar script' }).click()
  const migration = await migrationResponse
  if (!migration.ok()) throw new Error(`Geração da migração falhou (${migration.status()}).`)

  const migrationScript = await waitForDdlScript(
    page,
    (script) => script.includes('ALTER TABLE "users" ALTER COLUMN "username" TYPE VARCHAR(120)'),
    'o ALTER da edição de users.username no modo migração',
  )
  await migrationDialog.getByTestId('ddl-baseline-warning').waitFor()

  const sqlDownload = page.waitForEvent('download')
  await migrationDialog.getByRole('button', { name: 'Baixar .sql' }).click()
  const downloadedSql = await sqlDownload
  if (downloadedSql.suggestedFilename() !== 'ddl-postgres-migration.sql') {
    throw new Error(`O download do DDL gerou um arquivo inesperado: ${downloadedSql.suggestedFilename()}.`)
  }
  const sqlPath = await downloadedSql.path()
  if (!sqlPath) throw new Error('O download do DDL não gerou arquivo.')
  const downloadedScript = await readFile(sqlPath, 'utf8')
  if (!downloadedScript.includes('ALTER TABLE "users" ALTER COLUMN "username" TYPE VARCHAR(120)')) {
    throw new Error(`O arquivo .sql baixado não contém o ALTER da edição: ${downloadedScript}`)
  }
  if (downloadedScript !== migrationScript) {
    throw new Error('O conteúdo do .sql baixado difere do preview exibido.')
  }

  const baselinePut = page.waitForResponse(
    (candidate) =>
      candidate.request().method() === 'PUT' &&
      /^\/api\/projects\/[^/]+\/ddl\/baseline$/.test(new URL(candidate.url()).pathname),
  )
  const regenAfterCapture = page.waitForResponse(
    (candidate) =>
      candidate.request().method() === 'GET' &&
      /^\/api\/projects\/[^/]+\/ddl$/.test(new URL(candidate.url()).pathname) &&
      new URL(candidate.url()).searchParams.get('mode') === 'migration',
  )
  await migrationDialog.getByTestId('ddl-baseline-action').click()
  const baselineSaved = await baselinePut
  if (!baselineSaved.ok()) throw new Error(`PUT do baseline falhou (${baselineSaved.status()}).`)
  const regenerated = await regenAfterCapture
  if (!regenerated.ok()) throw new Error(`Regeração após sincronizar falhou (${regenerated.status()}).`)
  await migrationDialog.getByTestId('ddl-notice').waitFor()
  await waitForDdlScript(page, (script) => script.trim() === '', 'o script vazio após marcar como sincronizado')

  const afterSyncResponse = page.waitForResponse(
    (candidate) =>
      candidate.request().method() === 'GET' &&
      /^\/api\/projects\/[^/]+\/ddl$/.test(new URL(candidate.url()).pathname) &&
      new URL(candidate.url()).searchParams.get('mode') === 'migration',
  )
  await migrationDialog.getByRole('button', { name: 'Gerar script' }).click()
  const afterSync = await afterSyncResponse
  if (afterSync.status() === 409) throw new Error('Nova geração em modo migração retornou DDL_BASELINE_MISSING.')
  if (!afterSync.ok()) throw new Error(`Nova geração em modo migração falhou (${afterSync.status()}).`)
  const afterSyncScript = await waitForDdlScript(
    page,
    (script) => script.trim() === '',
    'a nova geração sem alterações',
  )
  if (afterSyncScript.trim().length !== 0) {
    throw new Error(`A migração após sincronizar deveria estar vazia: ${afterSyncScript}`)
  }
  if ((await migrationDialog.getByTestId('ddl-error').count()) > 0) {
    throw new Error('A nova geração em modo migração exibiu erro após marcar o banco como sincronizado.')
  }

  await migrationDialog.getByRole('button', { name: 'Fechar' }).click()

  await page.goto(`http://localhost:${webPort}/project/${projectId}`)
  await page.getByTestId('table-row-users').waitFor()
  await page.getByTestId('view-diagram').click()
  await page.getByTestId('diagram-node-users').waitFor()
  await page.waitForTimeout(800)

  await page.getByTestId('diagram-relationship-mode').click()
  await page.getByLabel('Escolher tabela users para relacionamento').evaluate((button) =>
    (button as HTMLButtonElement).click(),
  )
  await page.getByText('Destino users. Clique na tabela de origem.').waitFor()
  await page.getByLabel('Escolher tabela nova_tabela para relacionamento').evaluate((button) =>
    (button as HTMLButtonElement).click(),
  )
  const emphasisRelationshipDialog = page.getByRole('dialog', { name: 'Novo relacionamento' })
  await emphasisRelationshipDialog.waitFor()
  const emphasisRelationshipSave = waitForModelSave(page)
  await emphasisRelationshipDialog.getByRole('button', { name: 'Criar relacionamento' }).click()
  await emphasisRelationshipSave
  await page.waitForTimeout(700)

  const edgePath = page.locator('.react-flow__edge-path').first()
  const edgeHit = page.locator('[data-testid^="diagram-edge-hit-"]').first()
  const selectEdge = async () => {
    await edgeHit.focus()
    await page.keyboard.press('Enter')
  }
  await selectEdge()
  const bendHandle = page.getByTestId(/^diagram-edge-bend-/)
  await bendHandle.waitFor()
  const handleBox = await bendHandle.boundingBox()
  if (!handleBox) throw new Error('A alça de ajuste da relação não está visível.')
  await page.waitForTimeout(650)
  const bendLayoutSave = waitForDiagramSave(page)
  await bendHandle.dispatchEvent('pointerdown', {
    pointerId: 1,
    pointerType: 'mouse',
    buttons: 1,
    clientX: handleBox.x + handleBox.width / 2,
    clientY: handleBox.y + handleBox.height / 2,
  })
  await bendHandle.dispatchEvent('pointermove', {
    pointerId: 1,
    pointerType: 'mouse',
    buttons: 1,
    clientX: handleBox.x + 90,
    clientY: handleBox.y + 45,
  })
  await bendHandle.dispatchEvent('pointerup', { pointerId: 1, pointerType: 'mouse', buttons: 0 })
  await bendLayoutSave
  const savedBendLayout = await readPersistedDiagram(page, projectId)
  const savedBends = savedBendLayout.layouts.find((layout) => layout.zoneName === 'Principal')?.edgeBends ?? {}
  if (Object.keys(savedBends).length === 0) {
    throw new Error('O ajuste da dobra não foi persistido no layout da zona.')
  }
  const pathBeforeReload = await edgePath.getAttribute('d')
  await page.reload()
  await page.getByTestId('table-row-nova_tabela').waitFor()
  await page.getByTestId('view-diagram').click()
  await page.getByTestId('diagram-node-nova_tabela').waitFor()
  const reloadedPath = page.locator('.react-flow__edge-path').first()
  await reloadedPath.waitFor()
  if ((await reloadedPath.getAttribute('d')) !== pathBeforeReload) {
    throw new Error('A dobra ajustada não foi restaurada depois de recarregar o diagrama.')
  }
  await page.waitForTimeout(700)

  await page.getByTestId('table-row-nova_tabela').click()
  await page.waitForFunction(
    () =>
      document.querySelector('.react-flow__edge-path')?.getAttribute('class')?.includes('diagram-edge--outgoing') ??
      false,
  )

  const outgoingEdge = page.locator('.react-flow__edge-path').first()
  const outgoingClass = (await outgoingEdge.getAttribute('class')) ?? ''
  const outgoingStyle = (await outgoingEdge.getAttribute('style')) ?? ''
  if (!outgoingClass.includes('diagram-edge--outgoing') || outgoingClass.includes('diagram-edge--incoming')) {
    throw new Error(`A aresta de saída não recebeu o destaque esperado: ${outgoingClass}`)
  }
  if (!outgoingStyle.includes('diagram-edge-out') || !outgoingStyle.includes('diagram-edge-strong-width')) {
    throw new Error(`A aresta de saída não aplicou cor/espessura da direção: ${outgoingStyle}`)
  }
  if (!outgoingClass.includes('diagram-edge--animated')) {
    throw new Error('A aresta de saída não recebeu a animação de sentido FK → PK.')
  }
  if (!(await diagramNodeClass(page, 'nova_tabela')).includes('diagram-node--selected')) {
    throw new Error('O card nova_tabela não foi marcado como selecionado.')
  }
  if (!(await diagramNodeClass(page, 'users')).includes('diagram-node--incident')) {
    throw new Error('O card users não foi marcado como incidente.')
  }
  if ((await page.getByTestId('table-item-orders').getAttribute('data-emphasis')) !== 'muted') {
    throw new Error('A tabela orders deveria ficar esmaecida na árvore enquanto nova_tabela está selecionada.')
  }

  await page.getByTestId('table-row-users').click()
  await page.waitForFunction(
    () =>
      document.querySelector('.react-flow__edge-path')?.getAttribute('class')?.includes('diagram-edge--incoming') ??
      false,
  )

  const incomingEdge = page.locator('.react-flow__edge-path').first()
  const incomingClass = (await incomingEdge.getAttribute('class')) ?? ''
  const incomingStyle = (await incomingEdge.getAttribute('style')) ?? ''
  if (!incomingClass.includes('diagram-edge--incoming') || incomingClass.includes('diagram-edge--outgoing')) {
    throw new Error(`A aresta de entrada não recebeu o destaque esperado: ${incomingClass}`)
  }
  if (!incomingStyle.includes('diagram-edge-in') || !incomingStyle.includes('diagram-edge-strong-width')) {
    throw new Error(`A aresta de entrada não aplicou cor/espessura da direção: ${incomingStyle}`)
  }
  if (!incomingClass.includes('diagram-edge--animated')) {
    throw new Error('A aresta de entrada não recebeu a animação de sentido FK → PK.')
  }
  if (!(await diagramNodeClass(page, 'users')).includes('diagram-node--selected')) {
    throw new Error('O card users não foi marcado como selecionado.')
  }
  if (!(await diagramNodeClass(page, 'nova_tabela')).includes('diagram-node--incident')) {
    throw new Error('O card nova_tabela não foi marcado como incidente.')
  }

  await page.waitForTimeout(1500)
  const beforeStar = await readPersistedDiagram(page, projectId)
  const beforeStarPrincipal = beforeStar.layouts.find((layout) => layout.zoneName === 'Principal')
  if (!beforeStarPrincipal) throw new Error('O layout salvo não contém a zona Principal antes da organização.')

  let starSaves = 0
  const trackStarSaves = (response: import('playwright').Response) => {
    const request = response.request()
    if (request.method() !== 'PUT') return
    if (!/^\/api\/projects\/[^/]+\/diagram$/.test(new URL(response.url()).pathname)) return
    if (!response.ok()) return
    starSaves += 1
  }
  page.on('response', trackStarSaves)

  const starSaved = waitForDiagramSave(page)
  await page.getByTestId('diagram-auto-layout').click()
  await page.getByTestId('diagram-layout-star').click()
  await starSaved
  await page.waitForTimeout(1200)
  page.off('response', trackStarSaves)
  if (starSaves !== 1) {
    throw new Error(`A organização Em estrela deveria concluir um único PUT do diagrama; concluiu ${starSaves}.`)
  }

  const starLayout = await readPersistedDiagram(page, projectId)
  const starPrincipal = starLayout.layouts.find((layout) => layout.zoneName === 'Principal')
  if (!starPrincipal) throw new Error('O layout salvo não contém a zona Principal após a organização.')
  for (const table of ['users', 'nova_tabela', 'orders']) {
    if (!starPrincipal.positions[table]) {
      throw new Error(`A organização Em estrela não gravou a posição de ${table}.`)
    }
  }
  const moved = ['users', 'nova_tabela', 'orders'].some((table) => {
    const before = beforeStarPrincipal.positions[table]
    const after = starPrincipal.positions[table]
    return !before || Math.abs(before.x - after.x) > 0.01 || Math.abs(before.y - after.y) > 0.01
  })
  if (!moved) throw new Error('A organização Em estrela não alterou as posições salvas do diagrama.')

  await page.reload()
  await page.getByTestId('table-row-users').waitFor()
  await page.getByTestId('view-diagram').click()
  await page.getByTestId('diagram-node-users').waitFor()
  await page.waitForTimeout(1000)

  const restoredStar = await readPersistedDiagram(page, projectId)
  const restoredStarPrincipal = restoredStar.layouts.find((layout) => layout.zoneName === 'Principal')
  if (!restoredStarPrincipal) throw new Error('O layout salvo não contém a zona Principal após recarregar.')
  for (const table of ['users', 'nova_tabela', 'orders']) {
    const expected = starPrincipal.positions[table]
    const actual = restoredStarPrincipal.positions[table]
    if (!actual || Math.abs(actual.x - expected.x) > 0.01 || Math.abs(actual.y - expected.y) > 0.01) {
      throw new Error(
        `A posição de ${table} não foi mantida após recarregar (${JSON.stringify(expected)} -> ${JSON.stringify(actual)}).`,
      )
    }
  }

  const restoredStarNodes = await page.evaluate(
    (tables) => {
      const result: Record<string, { x: number; y: number }> = {}
      for (const table of tables) {
        const node = document.querySelector(`[data-testid="rf__node-${table}"]`)
        const translate = node instanceof HTMLElement ? node.style.transform.match(/-?[\d.]+/g) : null
        result[table] = {
          x: translate ? Number(translate[0]) : Number.NaN,
          y: translate ? Number(translate[1]) : Number.NaN,
        }
      }
      return result
    },
    ['users', 'nova_tabela', 'orders'],
  )
  for (const table of ['users', 'nova_tabela', 'orders']) {
    const expected = starPrincipal.positions[table]
    const actual = restoredStarNodes[table]
    if (Math.abs(actual.x - expected.x) > 3 || Math.abs(actual.y - expected.y) > 3) {
      throw new Error(
        `O card ${table} não voltou na posição do layout Em estrela (${JSON.stringify(expected)} -> ${JSON.stringify(actual)}).`,
      )
    }
  }

  // Redesenho do workspace: tema persistido, foco reversível e níveis de detalhe.
  const themeBefore = await page.evaluate(() => document.documentElement.dataset.theme)
  await page.getByTestId('theme-toggle').click()
  await page.waitForTimeout(300)
  const themeAfter = await page.evaluate(() => document.documentElement.dataset.theme)
  if (themeAfter === themeBefore) {
    throw new Error('O botão de tema não alterou o tema aplicado.')
  }

  await page.reload()
  await page.getByTestId('table-row-users').waitFor()
  const themeReloaded = await page.evaluate(() => document.documentElement.dataset.theme)
  if (themeReloaded !== themeAfter) {
    throw new Error(`O tema não foi preservado após recarregar (${themeAfter} -> ${themeReloaded}).`)
  }
  await page.getByTestId('view-diagram').click()
  await page.getByTestId('diagram-node-users').waitFor()

  const focusWrites = { count: 0 }
  const trackFocusWrites = (response: { request: () => { method: () => string }; url: () => string }) => {
    if (response.request().method() !== 'PUT') return
    if (!/^\/api\/projects\/[^/]+\/diagram$/.test(new URL(response.url()).pathname)) return
    focusWrites.count += 1
  }
  page.on('response', trackFocusWrites)

  await page.getByTestId('table-row-users').click()
  await page.getByTestId('diagram-focus').waitFor()
  const nodesBeforeFocus = await page.locator('.react-flow__node').count()
  await page.getByTestId('diagram-focus').click()
  await page.getByTestId('diagram-focus-chip').waitFor()
  const nodesInFocus = await page.locator('.react-flow__node').count()
  if (nodesInFocus >= nodesBeforeFocus) {
    throw new Error(`O foco não reduziu o canvas (${nodesBeforeFocus} -> ${nodesInFocus}).`)
  }
  if ((await page.getByTestId('diagram-add-table').count()) !== 0) {
    throw new Error('O foco expôs controles de edição.')
  }
  await page.getByTestId('diagram-focus-exit').click()
  await page.getByTestId('diagram-focus-chip').waitFor({ state: 'detached' })
  const nodesRestored = await page.locator('.react-flow__node').count()
  if (nodesRestored !== nodesBeforeFocus) {
    throw new Error(`O foco não restaurou a zona (${nodesBeforeFocus} -> ${nodesRestored}).`)
  }
  page.off('response', trackFocusWrites)
  if (focusWrites.count > 0) {
    throw new Error(`O foco em relações gravou ${focusWrites.count} layout(s), mas deveria ser só leitura.`)
  }

  await page.getByTestId('diagram-detail-toggle').click()
  await page.waitForTimeout(400)
  if ((await page.getByTestId('diagram-detail-toggle').getAttribute('aria-pressed')) !== 'true') {
    throw new Error('O modo compacto não ficou ativo após alternar os detalhes.')
  }
  await page.getByTestId('diagram-detail-toggle').click()
  await page.waitForTimeout(300)

  const viewerEmail = 'viewer@e2e.local'
  const viewerPassword = 'e2e-viewer-password'
  const viewerStatus = await page.evaluate(
    async (input) => {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
      if (!response.ok && response.status !== 409) {
        throw new Error(`POST /api/users falhou (${response.status}).`)
      }
      return response.status
    },
    { email: viewerEmail, password: viewerPassword, role: 'VIEWER' },
  )
  if (viewerStatus !== 201 && viewerStatus !== 409) {
    throw new Error(`Status inesperado ao criar o VIEWER: ${viewerStatus}.`)
  }

  const viewerContext = await browser.newContext()
  const viewerPage = await viewerContext.newPage()
  viewerPage.setDefaultTimeout(20000)
  try {
    await viewerPage.goto(`http://localhost:${webPort}/login`)
    await viewerPage.getByLabel('E-mail').fill(viewerEmail)
    await viewerPage.getByLabel('Senha').fill(viewerPassword)
    await viewerPage.getByRole('button', { name: 'Entrar' }).click()
    await viewerPage.getByRole('heading', { name: 'Seus projetos' }).waitFor()

    await viewerPage.goto(`http://localhost:${webPort}/project/${projectId}`)
    await viewerPage.getByTestId('table-row-users').waitFor()
    await viewerPage.getByTestId('view-diagram').click()
    await viewerPage.getByTestId('diagram-node-users').waitFor()
    await viewerPage.getByTestId('diagram-toolbar').waitFor()

    for (const testId of ['diagram-add-table', 'diagram-relationship-mode', 'diagram-auto-layout']) {
      if ((await viewerPage.getByTestId(testId).count()) !== 0) {
        throw new Error(`O VIEWER viu o controle de edição ${testId}.`)
      }
    }
    for (const testId of [
      'diagram-zoom-in',
      'diagram-zoom-out',
      'diagram-fit-view',
      'diagram-export-png',
      'diagram-export-svg',
    ]) {
      await viewerPage.getByTestId(testId).waitFor()
    }
  } finally {
    await viewerContext.close()
  }

  await page.goto(`http://localhost:${webPort}/project/${projectId}`)
  await page.getByTestId('table-row-nova_tabela').waitFor()
  await page.getByTestId('view-diagram').click()
  await page.getByTestId('diagram-node-nova_tabela').waitFor()
  const deleteHit = page.locator('[data-testid^="diagram-edge-hit-"]').first()
  await deleteHit.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Delete')
  const deleteRelationshipDialog = page.getByRole('dialog', { name: 'Excluir relacionamento' })
  await deleteRelationshipDialog.waitFor()
  const deleteRelationshipSave = waitForModelSave(page)
  await deleteRelationshipDialog.getByRole('button', { name: 'Excluir' }).click()
  await deleteRelationshipSave
  const afterKeyboardDelete = persistedTable(await readPersistedProject(page, projectId), 'nova_tabela')
  if (afterKeyboardDelete.relationships.parents.length > 0) {
    throw new Error('Delete não removeu o relacionamento selecionado na aresta.')
  }

  await page.getByTestId('diagram-relationship-mode').click()
  await page.getByLabel('Escolher tabela nova_tabela para relacionamento').evaluate((button) =>
    (button as HTMLButtonElement).click(),
  )
  await page.getByText('Destino nova_tabela. Clique na tabela de origem.').waitFor()
  await page.getByLabel('Escolher tabela nova_tabela para relacionamento').evaluate((button) =>
    (button as HTMLButtonElement).click(),
  )
  const selfDialog = page.getByRole('dialog', { name: 'Novo relacionamento' })
  await selfDialog.waitFor()
  const selfFk = selfDialog.getByLabel('Nome da coluna estrangeira')
  await selfFk.fill('gestor_id')
  const selfCreate = waitForModelSave(page)
  await selfDialog.getByRole('button', { name: 'Criar relacionamento' }).click()
  await selfCreate
  await page.getByTestId('diagram-column-nova_tabela-gestor_id').waitFor()
  const selfEdgeHit = page.locator('[data-testid^="diagram-edge-hit-relationship:nova_tabela:nova_tabela"]')
  await selfEdgeHit.waitFor()
  await selfEdgeHit.focus()
  await page.keyboard.press('Enter')
  const selfBend = page.locator('[data-testid^="diagram-edge-bend-relationship:nova_tabela:nova_tabela"]')
  await selfBend.waitFor()
  const selfBendBox = await selfBend.boundingBox()
  if (!selfBendBox) throw new Error('Alça do auto-relacionamento não está visível.')
  await page.mouse.move(selfBendBox.x + selfBendBox.width / 2, selfBendBox.y + selfBendBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(selfBendBox.x + 80, selfBendBox.y + 24, { steps: 4 })
  await page.mouse.up()
  const persistedSelf = persistedTable(await readPersistedProject(page, projectId), 'nova_tabela')
  if (!persistedSelf.relationships.parents.some((rel) => rel.table === 'nova_tabela' && rel.local_columns.includes('gestor_id'))) {
    throw new Error('O auto-relacionamento não foi persistido.')
  }
  const deleteSelf = waitForModelSave(page)
  await page.keyboard.press('Delete')
  const selfDeleteDialog = page.getByRole('dialog', { name: 'Excluir relacionamento' })
  await selfDeleteDialog.waitFor()
  await selfDeleteDialog.getByRole('button', { name: 'Excluir' }).click()
  await deleteSelf
  const afterSelfDelete = persistedTable(await readPersistedProject(page, projectId), 'nova_tabela')
  if (afterSelfDelete.relationships.parents.some((rel) => rel.table === 'nova_tabela')) {
    throw new Error('A exclusão do auto-relacionamento não foi persistida.')
  }

  console.log(
    'E2E smoke ok: login, projeto via SQL, descrição, aprovação, agente (fake, projeto e tabela), diagrama (arraste, zoom e layout persistidos), export JSON, viewer read-only (somente GET), edição no canvas (tabela, relacionamento normal e auto-relacionamento, undo, Escape, navegação e arestas), zonas (criar em zona ativa, arrastar da árvore, remover sem excluir, localizar por outra zona e export PNG/SVG), DDL Postgres/migração e redesenho do workspace (temas, foco na vizinhança e níveis de detalhe).',
  )
} finally {
  await browser?.close()
  web.kill()
  api.kill()
  await Promise.allSettled([web.exited, api.exited])
  await rm(workDir, { recursive: true, force: true })
}
