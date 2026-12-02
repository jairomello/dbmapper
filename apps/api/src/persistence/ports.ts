import type { DatabaseModel, DescriptionSource, ReviewStatus } from '@dbmapper/domain'

export interface ProjectRecord {
  id: string
  name: string
  description: string
  businessTerms: string[]
  reviewed: boolean
  descriptionSource: DescriptionSource
  reviewedBy: string | null
  reviewedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface TableRecord {
  id: string
  projectId: string
  name: string
  description: string
  businessTerms: string[]
  status: ReviewStatus
  reviewed: boolean
  descriptionSource: DescriptionSource
  reviewedBy: string | null
  reviewedAt: string | null
  position: number
  createdAt: string
  updatedAt: string
}

export interface ColumnRecord {
  id: string
  tableId: string
  name: string
  type: string
  primaryKey: boolean
  foreignKey: boolean
  description: string
  businessTerms: string[]
  status: ReviewStatus
  reviewed: boolean
  descriptionSource: DescriptionSource
  reviewedBy: string | null
  reviewedAt: string | null
  position: number
  createdAt: string
  updatedAt: string
}

export interface RelationshipRecord {
  id: string
  tableId: string
  targetTable: string
  localColumns: string[]
  referencedColumns: string[]
  constraintName: string
  description: string
  reviewed: boolean
  descriptionSource: DescriptionSource
  reviewedBy: string | null
  reviewedAt: string | null
  position: number
  createdAt: string
  updatedAt: string
}

export interface ProjectAggregate {
  project: ProjectRecord
  tables: TableRecord[]
  columns: ColumnRecord[]
  relationships: RelationshipRecord[]
}

export interface ProjectSummary {
  id: string
  name: string
  description: string
  createdAt: string
  updatedAt: string
}

export interface CreateProjectInput {
  name: string
  description?: string
}

export interface ImportRunRecord {
  id: string
  projectId: string
  sqlHash: string
  planSnapshot: string
  createdAt: string
}

export interface CreateImportRunInput {
  sqlHash: string
  planSnapshot: string
}

export interface ApplyModelResult {
  model: ProjectAggregate
  run: ImportRunRecord
}

export interface DdlBaselineRecord {
  projectId: string
  database: DatabaseModel
  capturedAt: string
  capturedBy: string | null
}

export interface SaveDdlBaselineInput {
  projectId: string
  database: DatabaseModel
  actorUserId?: string | null
  now?: string
  audit?: InsertEventInput
}

export interface MutationContext {
  actorUserId?: string | null
  audit?: InsertEventInput
}

export const USER_ROLES = ['ADMIN', 'MEMBER', 'VIEWER'] as const
export type UserRole = (typeof USER_ROLES)[number]

export interface UserRecord {
  id: string
  email: string
  passwordHash: string
  role: UserRole
  createdAt: string
  updatedAt: string
}

export interface CreateUserInput {
  email: string
  passwordHash: string
  role: UserRole
}

export interface UserMutationOptions {
  now?: string
  audit?: InsertEventInput
}

export interface UserRepository {
  create(input: CreateUserInput, options?: UserMutationOptions): UserRecord
  findByEmail(email: string): UserRecord | null
  findById(id: string): UserRecord | null
  list(): UserRecord[]
  updateRole(id: string, role: UserRole, options?: UserMutationOptions): UserRecord | null
  countByRole(role: UserRole): number
}

export interface LoginAttemptRepository {
  record(identity: string, ip: string, attemptedAt: string): void
  listSince(identity: string, since: string): string[]
  pruneBefore(before: string): void
  clear(identity: string): void
}

export const DESCRIPTION_ITEM_TYPES = ['table', 'column', 'relationship'] as const
export type DescriptionItemType = (typeof DESCRIPTION_ITEM_TYPES)[number]

export interface SetItemDescriptionInput {
  projectId: string
  itemType: DescriptionItemType
  itemId: string
  description: string
  source: DescriptionSource
  actorUserId?: string | null
  now?: string
}

export interface SetItemDescriptionResult {
  projectId: string
  itemType: DescriptionItemType
  itemId: string
  description: string
  descriptionSource: DescriptionSource
  reviewed: boolean
  changed: boolean
  updatedAt: string
}

export interface CreateProjectOptions {
  now?: string
  audit?: InsertEventInput
}

export interface DiagramPosition {
  x: number
  y: number
  width?: number
  height?: number
}

export interface DiagramEdgeBend {
  axis: 'x' | 'y'
  coordinate: number
}

export const DEFAULT_DIAGRAM_ZONE = 'Principal'

export interface DiagramLayoutRecord {
  projectId: string
  zoneName: string
  positions: Record<string, DiagramPosition>
  edgeBends: Record<string, DiagramEdgeBend>
  viewportX: number
  viewportY: number
  zoom: number
  updatedAt: string | null
  updatedBy: string | null
}

export interface PutDiagramLayoutInput {
  projectId: string
  positions: Record<string, DiagramPosition>
  edgeBends?: Record<string, DiagramEdgeBend>
  viewportX: number
  viewportY: number
  zoom: number
  zoneName?: string
  actorUserId?: string | null
  now?: string
  audit?: InsertEventInput
}

export interface DiagramZoneRecord {
  name: string
  tabOrder: number
  members: string[]
}

export interface DiagramZoneInput {
  name: string
  tabOrder: number
  members: string[]
}

export interface DiagramLayoutInput {
  zoneName: string
  positions: Record<string, DiagramPosition>
  edgeBends?: Record<string, DiagramEdgeBend>
  viewportX: number
  viewportY: number
  zoom: number
}

export interface DiagramDocumentRecord {
  projectId: string
  zones: DiagramZoneRecord[]
  layouts: DiagramLayoutRecord[]
}

export interface PutDiagramDocumentInput {
  projectId: string
  zones?: DiagramZoneInput[]
  layouts: DiagramLayoutInput[]
  actorUserId?: string | null
  now?: string
  audit?: InsertEventInput
}

export interface DiagramDocumentIssue {
  path: string
  message: string
  code: string
}

export class DiagramDocumentValidationError extends Error {
  readonly issues: DiagramDocumentIssue[]

  constructor(issues: DiagramDocumentIssue[]) {
    super('Documento de diagrama inválido.')
    this.name = 'DiagramDocumentValidationError'
    this.issues = issues
  }
}

export interface ProjectRepository {
  create(input: CreateProjectInput, options?: CreateProjectOptions): ProjectRecord
  list(): ProjectSummary[]
  get(id: string): ProjectAggregate | null
  updateName(id: string, name: string, context?: MutationContext): ProjectSummary | null
  replaceModel(id: string, database: DatabaseModel, context?: MutationContext): ProjectAggregate | null
  applyModel(
    id: string,
    database: DatabaseModel,
    run: CreateImportRunInput,
    context?: MutationContext,
  ): ApplyModelResult | null
  listImportRuns(projectId: string): ImportRunRecord[]
  setItemDescription(input: SetItemDescriptionInput): SetItemDescriptionResult | null
  getDiagramLayout(projectId: string, zoneName?: string): DiagramLayoutRecord | null
  putDiagramLayout(input: PutDiagramLayoutInput): DiagramLayoutRecord | null
  getDiagramDocument(projectId: string): DiagramDocumentRecord | null
  putDiagramDocument(input: PutDiagramDocumentInput): DiagramDocumentRecord | null
  saveDdlBaseline(input: SaveDdlBaselineInput): DdlBaselineRecord | null
  readDdlBaseline(projectId: string): DdlBaselineRecord | null
}

export interface ApiKeyRecord {
  id: string
  ownerId: string
  name: string
  keyHash: string
  keyPrefix: string
  projectScope: string | null
  expiresAt: string | null
  revokedAt: string | null
  createdAt: string
  lastUsedAt: string | null
}

export interface CreateApiKeyInput {
  ownerId: string
  name: string
  keyHash: string
  keyPrefix: string
  projectScope?: string | null
  expiresAt?: string | null
}

export interface ApiKeyRepository {
  create(input: CreateApiKeyInput, options?: { now?: string; audit?: InsertEventInput }): ApiKeyRecord
  listByOwner(ownerId: string): ApiKeyRecord[]
  findByHash(hash: string): ApiKeyRecord | null
  findUsableByHash(hash: string, now: string): ApiKeyRecord | null
  revoke(ownerId: string, id: string, options?: { now?: string; audit?: InsertEventInput }): ApiKeyRecord | null
  touchLastUsed(id: string, now: string): void
}

export const AGENT_JOB_SCOPES = ['project', 'table'] as const
export type AgentJobScope = (typeof AGENT_JOB_SCOPES)[number]

export const AGENT_JOB_STATUSES = ['queued', 'running', 'succeeded', 'failed'] as const
export type AgentJobStatus = (typeof AGENT_JOB_STATUSES)[number]

export const AI_SUGGESTION_ITEM_TYPES = ['table', 'column'] as const
export type AiSuggestionItemType = (typeof AI_SUGGESTION_ITEM_TYPES)[number]

export const AI_SUGGESTION_STATUSES = ['pending', 'applied', 'rejected'] as const
export type AiSuggestionStatus = (typeof AI_SUGGESTION_STATUSES)[number]

export interface AgentJobRecord {
  id: string
  projectId: string
  scope: AgentJobScope
  tableId: string | null
  status: AgentJobStatus
  attempts: number
  leaseExpiresAt: string | null
  requestedBy: string
  error: string | null
  stats: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface AiSuggestionRecord {
  id: string
  projectId: string
  jobId: string
  itemType: AiSuggestionItemType
  itemId: string
  tableId: string | null
  suggestedDescription: string
  context: Record<string, unknown>
  status: AiSuggestionStatus
  requestedBy: string
  decidedBy: string | null
  decidedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface EventRecord {
  id: string
  projectId: string | null
  actorUserId: string | null
  action: string
  subjectType: string
  subjectId: string
  payload: Record<string, unknown>
  createdAt: string
}

export interface InsertEventInput {
  projectId?: string | null
  actorUserId?: string | null
  action: string
  subjectType: string
  subjectId: string
  payload?: Record<string, unknown>
  createdAt?: string
}

export interface CreateAgentJobInput {
  id?: string
  projectId: string
  scope: AgentJobScope
  tableId?: string | null
  requestedBy: string
  stats?: Record<string, unknown>
}

export interface CreateAgentJobOptions {
  now?: string
  audit?: InsertEventInput
}

export interface CreateAiSuggestionInput {
  projectId: string
  jobId: string
  itemType: AiSuggestionItemType
  itemId: string
  tableId?: string | null
  suggestedDescription: string
  context?: Record<string, unknown>
  requestedBy: string
}

export interface DecisionAudit {
  projectId: string
  action: string
  subjectType: string
  subjectId: string
  payload?: Record<string, unknown>
}

export interface SuggestionDecisionResult {
  decided: AiSuggestionRecord[]
  skipped: string[]
}

export interface AgentJobRepository {
  create(input: CreateAgentJobInput, options?: CreateAgentJobOptions): AgentJobRecord
  get(id: string): AgentJobRecord | null
  listByProject(projectId: string): AgentJobRecord[]
  claimNext(now: string, leaseExpiresAt: string): AgentJobRecord | null
  heartbeat(id: string, leaseExpiresAt: string, now: string): void
  succeed(id: string, stats: Record<string, unknown>, now: string): AgentJobRecord | null
  fail(id: string, error: string, stats: Record<string, unknown>, now: string): AgentJobRecord | null
}

export interface SuggestionRepository {
  replacePending(inputs: CreateAiSuggestionInput[], now: string): AiSuggestionRecord[]
  get(id: string): AiSuggestionRecord | null
  list(projectId: string, status?: AiSuggestionStatus): AiSuggestionRecord[]
  editPending(
    projectId: string,
    id: string,
    text: string,
    actorUserId: string,
    now: string,
    audit: DecisionAudit,
  ): AiSuggestionRecord | null
  apply(
    projectId: string,
    ids: string[],
    actorUserId: string,
    now: string,
    audit: DecisionAudit,
  ): SuggestionDecisionResult
  reject(
    projectId: string,
    ids: string[],
    actorUserId: string,
    now: string,
    audit: DecisionAudit,
  ): SuggestionDecisionResult
}

export interface EventListFilters {
  action?: string
  projectId?: string
  limit?: number
}

export interface EventWithActor extends EventRecord {
  actorEmail: string | null
}

export interface EventRepository {
  insert(input: InsertEventInput): EventRecord
  list(projectId: string): EventRecord[]
  listAll(): EventRecord[]
  listEvents(filters?: EventListFilters): EventWithActor[]
}

export interface AgentRepositories {
  jobs: AgentJobRepository
  suggestions: SuggestionRepository
  events: EventRepository
}

export interface Persistence {
  projects: ProjectRepository
  users: UserRepository
  apiKeys: ApiKeyRepository
  loginAttempts: LoginAttemptRepository
  agent: AgentRepositories
  close(): void
}
