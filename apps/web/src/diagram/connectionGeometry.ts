export interface ConnectionRect {
  x: number
  y: number
  width: number
  height: number
}

export type ConnectionSide = 'top' | 'right' | 'bottom' | 'left'
export type EdgeBendAxis = 'x' | 'y'

export interface OrthogonalEdgeGeometry {
  path: string
  axis: EdgeBendAxis
  coordinate: number
  handleX: number
  handleY: number
}

export interface ConnectionPoint {
  x: number
  y: number
  side: ConnectionSide
  index: number
  normalX: number
  normalY: number
}

export interface ConnectionPair {
  source: ConnectionPoint
  target: ConnectionPoint
  score: number
}

const DISTRIBUTION = [0.25, 0.5, 0.75]
const SIDE_ORDER: readonly ConnectionSide[] = ['top', 'right', 'bottom', 'left']
const OUTWARD_PENALTY = 180
const CENTER_OFFSET_WEIGHT = 0.08

export function orthogonalEdgeGeometry(
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
  axis: EdgeBendAxis,
  savedCoordinate?: number,
): OrthogonalEdgeGeometry {
  const coordinate =
    typeof savedCoordinate === 'number' && Number.isFinite(savedCoordinate)
      ? savedCoordinate
      : axis === 'x'
        ? (sourceX + targetX) / 2
        : (sourceY + targetY) / 2

  if (axis === 'x') {
    return {
      path: `M ${sourceX},${sourceY} H ${coordinate} V ${targetY} H ${targetX}`,
      axis,
      coordinate,
      handleX: coordinate,
      handleY: (sourceY + targetY) / 2,
    }
  }

  return {
    path: `M ${sourceX},${sourceY} V ${coordinate} H ${targetX} V ${targetY}`,
    axis,
    coordinate,
    handleX: (sourceX + targetX) / 2,
    handleY: coordinate,
  }
}

export function selfRelationshipGeometry(
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
  rank: number,
  savedCoordinate?: number,
  side: 'left' | 'right' = 'right',
): OrthogonalEdgeGeometry {
  const lane = savedCoordinate ?? (side === 'right'
    ? Math.max(sourceX, targetX) + 30 + Math.max(0, rank) * 14
    : Math.min(sourceX, targetX) - 30 - Math.max(0, rank) * 14)
  return orthogonalEdgeGeometry(sourceX, sourceY, targetX, targetY, 'x', lane)
}

export function candidateConnectionPoints(rect: ConnectionRect): ConnectionPoint[] {
  return SIDE_ORDER.flatMap((side) =>
    DISTRIBUTION.map((ratio, index) => {
      if (side === 'top') {
        return { x: rect.x + rect.width * ratio, y: rect.y, side, index, normalX: 0, normalY: -1 }
      }
      if (side === 'right') {
        return {
          x: rect.x + rect.width,
          y: rect.y + rect.height * ratio,
          side,
          index,
          normalX: 1,
          normalY: 0,
        }
      }
      if (side === 'bottom') {
        return {
          x: rect.x + rect.width * ratio,
          y: rect.y + rect.height,
          side,
          index,
          normalX: 0,
          normalY: 1,
        }
      }
      return { x: rect.x, y: rect.y + rect.height * ratio, side, index, normalX: -1, normalY: 0 }
    }),
  )
}

export function bestConnectionPair(sourceRect: ConnectionRect, targetRect: ConnectionRect): ConnectionPair {
  const sourceCenter = { x: sourceRect.x + sourceRect.width / 2, y: sourceRect.y + sourceRect.height / 2 }
  const targetCenter = { x: targetRect.x + targetRect.width / 2, y: targetRect.y + targetRect.height / 2 }
  let best: ConnectionPair | null = null

  for (const source of candidateConnectionPoints(sourceRect)) {
    for (const target of candidateConnectionPoints(targetRect)) {
      const dx = target.x - source.x
      const dy = target.y - source.y
      const directionPenalty =
        (dx * source.normalX + dy * source.normalY < 0 ? OUTWARD_PENALTY : 0) +
        (-dx * target.normalX - dy * target.normalY < 0 ? OUTWARD_PENALTY : 0)
      const centerOffset =
        Math.abs(source.x - sourceCenter.x) +
        Math.abs(source.y - sourceCenter.y) +
        Math.abs(target.x - targetCenter.x) +
        Math.abs(target.y - targetCenter.y)
      const score = Math.abs(dx) + Math.abs(dy) + directionPenalty + centerOffset * CENTER_OFFSET_WEIGHT

      // Iteration order (side then candidate index) is the stable tie-break.
      if (!best || score < best.score) best = { source, target, score }
    }
  }

  if (!best) throw new Error('Não foi possível calcular pontos de conexão.')
  return best
}
