import { tokenize } from './tokenize'
import {
  MIN_WORDS,
  type Evaluation,
  type MetricDefinition,
  type MetricResult,
  type ReadabilityScores,
  type TextCounts,
} from './types'

export const METRIC_DEFS: readonly MetricDefinition[] = [
  {
    id: 'fleschKincaid',
    label: 'Flesch–Kincaid Grade Level',
    short: 'FK',
    failIf: 'gt',
    threshold: 8,
  },
  {
    id: 'fleschReadingEase',
    label: 'Flesch Reading Ease',
    short: 'FRE',
    failIf: 'lt',
    threshold: 70,
  },
  {
    id: 'gunningFog',
    label: 'Gunning Fog',
    short: 'Fog',
    failIf: 'gt',
    threshold: 10,
  },
  {
    id: 'smog',
    label: 'SMOG',
    short: 'SMOG',
    failIf: 'gt',
    threshold: 10,
  },
  {
    id: 'colemanLiau',
    label: 'Coleman–Liau',
    short: 'CLI',
    failIf: 'gt',
    threshold: 9,
  },
  {
    id: 'ari',
    label: 'ARI',
    short: 'ARI',
    failIf: 'gt',
    threshold: 8,
  },
  {
    id: 'lix',
    label: 'LIX',
    short: 'LIX',
    failIf: 'gt',
    threshold: 35,
  },
]

export function roundScore(value: number, places = 2): number {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

/** Vale Readability formulas, evaluated from shared counts. */
export function scoreFromCounts(counts: TextCounts): ReadabilityScores {
  const { words, sentences, syllables, characters, complexWords, polysyllabicWords, longWords } =
    counts

  const wordsPerSentence = words / sentences
  const syllablesPerWord = syllables / words
  const complexPerWord = complexWords / words

  return {
    fleschKincaid: roundScore(0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59),
    fleschReadingEase: roundScore(206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord),
    gunningFog: roundScore(0.4 * (wordsPerSentence + 100 * complexPerWord)),
    smog: roundScore(1.043 * Math.sqrt((polysyllabicWords * 30) / sentences) + 3.1291),
    colemanLiau: roundScore(0.0588 * (characters / words) * 100 - 0.296 * (sentences / words) * 100 - 15.8),
    ari: roundScore(4.71 * (characters / words) + 0.5 * wordsPerSentence - 21.43),
    lix: roundScore(wordsPerSentence + (longWords * 100) / words),
  }
}

export function assessMetrics(scores: ReadabilityScores): MetricResult[] {
  return METRIC_DEFS.map((def) => {
    const value = scores[def.id]
    const passed = def.failIf === 'gt' ? value <= def.threshold : value >= def.threshold
    return {
      id: def.id,
      label: def.label,
      short: def.short,
      value,
      threshold: def.threshold,
      failIf: def.failIf,
      passed,
    }
  })
}

export function unscoredEvaluation(text = ''): Evaluation {
  return {
    tooShort: true,
    counts: tokenize(text),
    scores: null,
    metrics: null,
    passCount: 0,
  }
}

export function evaluateText(text: string): Evaluation {
  const counts = tokenize(text)
  if (counts.words < MIN_WORDS || counts.sentences < 1) {
    return {
      tooShort: true,
      counts,
      scores: null,
      metrics: null,
      passCount: 0,
    }
  }

  const scores = scoreFromCounts(counts)
  const metrics = assessMetrics(scores)
  return {
    tooShort: false,
    counts,
    scores,
    metrics,
    passCount: metrics.filter((metric) => metric.passed).length,
  }
}

/** Overall grade from layers that individually pass the word floor. Empty if none do. */
export function evaluateOverall(layerTexts: string[]): Evaluation {
  const scored = layerTexts.filter((text) => !evaluateText(text).tooShort)
  if (scored.length === 0) return unscoredEvaluation()
  return evaluateText(scored.map((text) => text.trim()).join('\n'))
}

export function previewText(text: string, maxLength = 80): string {
  const collapsed = text.replace(/\s+/g, ' ').trim()
  if (collapsed.length <= maxLength) return collapsed
  return `${collapsed.slice(0, maxLength - 1).trimEnd()}…`
}
