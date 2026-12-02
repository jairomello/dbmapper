import { describe, expect, test } from 'bun:test'
import { orthogonalEdgeGeometry, selfRelationshipGeometry } from './connectionGeometry'

describe('orthogonalEdgeGeometry', () => {
  test('cria rota horizontal-corredor sem curvas e com alça na dobra', () => {
    expect(orthogonalEdgeGeometry(10, 20, 110, 80, 'x')).toEqual({
      path: 'M 10,20 H 60 V 80 H 110',
      axis: 'x',
      coordinate: 60,
      handleX: 60,
      handleY: 50,
    })
  })

  test('cria rota vertical-corredor e aplica coordenada persistida', () => {
    expect(orthogonalEdgeGeometry(10, 20, 110, 80, 'y', 35)).toEqual({
      path: 'M 10,20 V 35 H 110 V 80',
      axis: 'y',
      coordinate: 35,
      handleX: 60,
      handleY: 35,
    })
  })

  test('ignora coordenada persistida não finita', () => {
    expect(orthogonalEdgeGeometry(10, 20, 110, 80, 'x', Number.NaN).coordinate).toBe(60)
  })
})

describe('selfRelationshipGeometry', () => {
  test('distribui auto-arestas em trilhas progressivamente externas', () => {
    const inner = selfRelationshipGeometry(220, 170, 220, 90, 0)
    const middle = selfRelationshipGeometry(220, 205, 220, 90, 1)
    const outer = selfRelationshipGeometry(220, 240, 220, 90, 2)
    expect(inner.coordinate).toBe(250)
    expect(middle.coordinate).toBe(264)
    expect(outer.coordinate).toBe(278)
    expect(inner.path).toContain('V 90')
    expect(middle.path).toContain('V 90')
    expect(outer.path).toContain('V 90')
  })

  test('mantém a trilha ajustada pelo usuário', () => {
    expect(selfRelationshipGeometry(220, 170, 220, 90, 1, 340).coordinate).toBe(340)
  })
})
