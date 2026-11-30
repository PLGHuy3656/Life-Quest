export type SocialImageShape = 'RECTANGLE' | 'SQUARE' | 'CIRCLE' | 'TRIANGLE'

export const SOCIAL_IMAGE_SHAPES: ReadonlyArray<{
  id: SocialImageShape
  label: string
  icon: string
}> = [
  { id: 'RECTANGLE', label: 'Chữ nhật', icon: '▭' },
  { id: 'SQUARE', label: 'Vuông', icon: '▢' },
  { id: 'CIRCLE', label: 'Tròn', icon: '◯' },
  { id: 'TRIANGLE', label: 'Tam giác', icon: '△' }
]

export function normalizeImageShape(value: unknown): SocialImageShape {
  return value === 'SQUARE' || value === 'CIRCLE' || value === 'TRIANGLE' ? value : 'RECTANGLE'
}
