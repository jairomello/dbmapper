export type WheelAction =
  | { kind: 'zoom'; deltaY: number }
  | { kind: 'pan'; x: number; y: number }

export interface CanvasViewport {
  x: number
  y: number
  zoom: number
}

type WheelLike = Pick<WheelEvent, 'deltaX' | 'deltaY' | 'ctrlKey' | 'shiftKey'>

/**
 * Traduz a roda do mouse: sem modificador rola verticalmente, Shift rola
 * horizontalmente e Ctrl dá zoom no canvas.
 */
export function wheelActionFor(event: WheelLike): WheelAction {
  if (event.ctrlKey) return { kind: 'zoom', deltaY: event.deltaY }
  if (event.shiftKey) return { kind: 'pan', x: -(event.deltaX || event.deltaY), y: 0 }
  return { kind: 'pan', x: 0, y: -event.deltaY }
}

export function zoomViewportAtPoint(
  viewport: CanvasViewport,
  pointX: number,
  pointY: number,
  deltaY: number,
  minZoom: number,
  maxZoom: number,
  sensitivity: number,
): CanvasViewport {
  const factor = Math.exp(-deltaY * sensitivity)
  const zoom = Math.min(maxZoom, Math.max(minZoom, viewport.zoom * factor))
  const ratio = zoom / viewport.zoom
  return {
    x: pointX - (pointX - viewport.x) * ratio,
    y: pointY - (pointY - viewport.y) * ratio,
    zoom,
  }
}
