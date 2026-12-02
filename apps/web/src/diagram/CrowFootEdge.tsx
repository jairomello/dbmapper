import { BaseEdge, EdgeLabelRenderer, Position, type EdgeProps } from '@xyflow/react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { manyFoot, oneTick, outward } from './crowfoot'
import { orthogonalEdgeGeometry, selfRelationshipGeometry } from './connectionGeometry'
import type { DiagramEdge } from './layout'

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function CrowFootEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  interactionWidth,
  data,
}: EdgeProps<DiagramEdge>) {
  const axis = sourcePosition === Position.Left || sourcePosition === Position.Right ? 'x' : 'y'
  const draggingPointerId = useRef<number | null>(null)
  const bendChangeRef = useRef(data?.onBendChange)
  bendChangeRef.current = data?.onBendChange

  useEffect(() => {
    function onPointerMove(event: PointerEvent) {
      if (draggingPointerId.current !== event.pointerId) return
      bendChangeRef.current?.(id, axis, event.clientX, event.clientY)
    }

    function stopDragging(event: PointerEvent) {
      if (draggingPointerId.current === event.pointerId) draggingPointerId.current = null
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', stopDragging)
    window.addEventListener('pointercancel', stopDragging)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', stopDragging)
      window.removeEventListener('pointercancel', stopDragging)
    }
  }, [axis, id])
  const bend = data?.edgeBend
  const geometry = data?.selfLoop
    ? selfRelationshipGeometry(
        sourceX,
        sourceY,
        targetX,
        targetY,
        data.selfLoopRank ?? 0,
        bend?.axis === 'x' ? bend.coordinate : undefined,
        data.selfLoopSide ?? 'right',
      )
    : orthogonalEdgeGeometry(
        sourceX,
        sourceY,
        targetX,
        targetY,
        axis,
        bend?.axis === axis ? bend.coordinate : undefined,
      )
  const selected = data?.selected ?? false
  const emphasis = data?.emphasis ?? 'none'
  const muted = data?.muted ?? false
  const directed = emphasis === 'outgoing' || emphasis === 'incoming'
  const animated = directed && !prefersReducedMotion()
  const stroke =
    selected
      ? 'var(--diagram-edge-selected, var(--accent))'
      : emphasis === 'outgoing'
        ? 'var(--diagram-edge-out)'
        : emphasis === 'incoming'
          ? 'var(--diagram-edge-in)'
          : 'var(--diagram-edge-color)'
  const strokeWidth = selected
    ? 'var(--diagram-edge-strong-width)'
    : directed
      ? 'var(--diagram-edge-strong-width)'
      : 'var(--diagram-edge-width)'
  const edgeStyle: CSSProperties = { ...style, stroke, strokeWidth }
  const edgeClassName = [
    'diagram-edge',
    selected ? 'diagram-edge--selected' : '',
    directed ? `diagram-edge--${emphasis}` : '',
    muted ? 'diagram-edge--muted' : '',
    animated ? 'diagram-edge--animated' : '',
  ]
    .filter(Boolean)
    .join(' ')
  const markScale = directed ? 1.4 : 1
  const markStyle: CSSProperties = { stroke, strokeWidth, opacity: muted ? 0.25 : 1 }

  function markTransform(x: number, y: number): string {
    return `translate(${x} ${y}) scale(${markScale}) translate(${-x} ${-y})`
  }

  return (
    <>
      <BaseEdge
        id={id}
        path={geometry.path}
        style={edgeStyle}
        className={edgeClassName}
        interactionWidth={interactionWidth}
      />
      {data?.selfLoop ? (
        <EdgeLabelRenderer>
          <span
            className="pointer-events-none absolute select-none text-[10px] font-medium text-muted"
            style={{
              left: geometry.handleX + (data.selfLoopSide === 'left' ? -8 : 8),
              top: geometry.handleY,
              transform: 'translate(-50%, -50%) rotate(-90deg)',
              whiteSpace: 'nowrap',
            }}
            data-testid={`diagram-edge-label-${id}`}
          >
            {data.localColumns?.[0]}
          </span>
        </EdgeLabelRenderer>
      ) : null}
      {/* biome-ignore lint/a11y/useSemanticElements: o alvo SVG cobre o traçado inteiro; um botão HTML não acompanha essa geometria. */}
      <path
        d={geometry.path}
        fill="none"
        stroke="transparent"
        strokeWidth={Math.max(interactionWidth ?? 12, 12)}
        pointerEvents="stroke"
        className="nodrag nopan"
        role="button"
        tabIndex={0}
        aria-label={`Selecionar relacionamento ${data?.table ?? ''} → ${data?.relationship?.table ?? ''}`}
        data-testid={`diagram-edge-hit-${id}`}
        onClick={(event) => {
          event.stopPropagation()
          if (data?.table && data.relationship) data.onSelectEdge?.(id, data.table, data.relationship)
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          if (data?.table && data.relationship) data.onSelectEdge?.(id, data.table, data.relationship)
        }}
      />
      <path
        d={manyFoot(sourceX, sourceY, outward(sourcePosition))}
        fill="none"
        style={markStyle}
        transform={markTransform(sourceX, sourceY)}
        pointerEvents="none"
        data-testid={`diagram-edge-many-marker-${id}`}
      />
      <path
        d={oneTick(targetX, targetY, outward(targetPosition))}
        fill="none"
        style={markStyle}
        transform={markTransform(targetX, targetY)}
        pointerEvents="none"
        data-testid={`diagram-edge-one-marker-${id}`}
      />
      {selected && data?.canEdit && data.onBendChange ? (
        <EdgeLabelRenderer>
          <button
            type="button"
            className="nodrag nopan absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 cursor-move rounded-[2px] border-2 border-accent bg-white shadow-sm"
            style={{
              left: geometry.handleX,
              top: geometry.handleY,
              pointerEvents: 'all',
            }}
            data-testid={`diagram-edge-bend-${id}`}
            aria-label="Ajustar dobra do relacionamento"
             onPointerDown={(event) => {
              event.stopPropagation()
              draggingPointerId.current = event.pointerId
              if (typeof event.currentTarget.setPointerCapture === 'function') {
                event.currentTarget.setPointerCapture(event.pointerId)
              }
            }}
            onPointerMove={(event) => {
              if (draggingPointerId.current !== event.pointerId) return
              event.stopPropagation()
               data.onBendChange?.(id, data.selfLoop ? 'x' : geometry.axis, event.clientX, event.clientY)
            }}
          />
        </EdgeLabelRenderer>
      ) : null}
    </>
  )
}
