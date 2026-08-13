export const MIN_WORDS = 10
export const METRIC_COUNT = 7

export type TextCounts = {
  words: number
  sentences: number
  syllables: number
  characters: number
  complexWords: number
  polysyllabicWords: number
  longWords: number
}

export type ReadabilityScores = {
  fleschKincaid: number
  fleschReadingEase: number
  gunningFog: number
  smog: number
  colemanLiau: number
  ari: number
  lix: number
}

export type MetricId = keyof ReadabilityScores

export type MetricComparison = 'gt' | 'lt'

export type MetricDefinition = {
  id: MetricId
  label: string
  short: string
  failIf: MetricComparison
  threshold: number
}

export type MetricResult = {
  id: MetricId
  label: string
  short: string
  value: number
  threshold: number
  failIf: MetricComparison
  passed: boolean
}

export type Evaluation = {
  tooShort: boolean
  counts: TextCounts
  scores: ReadabilityScores | null
  metrics: MetricResult[] | null
  passCount: number
}

export type LayerReport = {
  id: string
  name: string
  preview: string
  tooShort: boolean
  scores: ReadabilityScores | null
  metrics: MetricResult[] | null
  passCount: number
}

export type FrameReport = {
  id: string
  name: string
  type: string
  tooShort: boolean
  scores: ReadabilityScores | null
  metrics: MetricResult[] | null
  passCount: number
  layerCount: number
  layers: LayerReport[]
}
