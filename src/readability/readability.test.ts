import { describe, expect, it } from 'vitest'
import { countSyllables, isComplexWord } from './syllables'
import { extractWords, splitSentences, tokenize } from './tokenize'
import { assessMetrics, evaluateOverall, evaluateText, previewText, scoreFromCounts } from './metrics'
import { MIN_WORDS } from './types'

describe('tokenize', () => {
  it('counts words and a single sentence', () => {
    const counts = tokenize('The cat sat on the mat.')
    expect(counts.words).toBe(6)
    expect(counts.sentences).toBe(1)
    expect(counts.characters).toBe(17)
  })

  it('splits sentences on punctuation and newlines', () => {
    expect(splitSentences('Hello there. How are you?')).toEqual(['Hello there', 'How are you'])
    expect(splitSentences('First line\nSecond line')).toEqual(['First line', 'Second line'])
  })

  it('keeps contractions as one word', () => {
    expect(extractWords("Don't stop believing.")).toEqual(["Don't", 'stop', 'believing'])
  })
})

describe('syllables', () => {
  it('returns at least one syllable for short words', () => {
    expect(countSyllables('cat')).toBe(1)
    expect(countSyllables('the')).toBe(1)
    expect(countSyllables('a')).toBe(1)
  })

  it('treats stemmed polysyllables as complex', () => {
    expect(isComplexWord('interesting')).toBe(true)
    expect(isComplexWord('cat')).toBe(false)
  })
})

describe('Vale formulas', () => {
  const counts = {
    words: 100,
    sentences: 10,
    syllables: 150,
    characters: 400,
    complexWords: 10,
    polysyllabicWords: 8,
    longWords: 20,
  }

  it('matches the Vale Readability equations', () => {
    expect(scoreFromCounts(counts)).toEqual({
      fleschKincaid: 6.01,
      fleschReadingEase: 69.79,
      gunningFog: 8,
      smog: 8.24,
      colemanLiau: 4.76,
      ari: 2.41,
      lix: 30,
    })
  })

  it('flags metrics against Vale default thresholds', () => {
    const metrics = assessMetrics(scoreFromCounts(counts))
    const byId = Object.fromEntries(metrics.map((metric) => [metric.id, metric]))

    expect(byId.fleschKincaid.passed).toBe(true)
    expect(byId.fleschReadingEase.passed).toBe(false)
    expect(byId.gunningFog.passed).toBe(true)
    expect(byId.smog.passed).toBe(true)
    expect(byId.colemanLiau.passed).toBe(true)
    expect(byId.ari.passed).toBe(true)
    expect(byId.lix.passed).toBe(true)
    expect(metrics.filter((metric) => metric.passed)).toHaveLength(6)
  })
})

describe('evaluateText', () => {
  it('marks copy below the word minimum as too short', () => {
    const result = evaluateText('Hello there')
    expect(result.tooShort).toBe(true)
    expect(result.counts.words).toBeLessThan(MIN_WORDS)
    expect(result.scores).toBeNull()
  })

  it('scores easy prose under the Flesch–Kincaid grade 8 target', () => {
    const result = evaluateText(
      'The cat sat on the mat. The dog ran to the park. We had a lot of fun on that warm day in the sun. The kids played with a red ball near the big tree.',
    )
    expect(result.tooShort).toBe(false)
    expect(result.scores).not.toBeNull()
    expect(result.scores!.fleschKincaid).toBeLessThanOrEqual(8)
    expect(result.metrics?.find((metric) => metric.id === 'fleschKincaid')?.passed).toBe(true)
  })

  it('scores dense academic prose above the Flesch–Kincaid target', () => {
    const result = evaluateText(
      'Notwithstanding the aforementioned considerations, the implementation of comprehensive methodological frameworks necessitates substantial interdisciplinary collaboration among institutional stakeholders. Subsequent recalibration of the organizational infrastructure remains indispensable for sustainable outcomes.',
    )
    expect(result.tooShort).toBe(false)
    expect(result.scores!.fleschKincaid).toBeGreaterThan(8)
    expect(result.metrics?.find((metric) => metric.id === 'fleschKincaid')?.passed).toBe(false)
  })

  it('truncates layer previews', () => {
    expect(previewText('Short copy')).toBe('Short copy')
    expect(previewText('A'.repeat(90)).endsWith('…')).toBe(true)
    expect(previewText('A'.repeat(90)).length).toBe(80)
  })
})

describe('evaluateOverall', () => {
  const prose =
    'The cat sat on the mat. The dog ran to the park. We had a lot of fun on that warm day in the sun. The kids played with a red ball near the big tree.'

  it('does not grade a frame when every layer is below the word floor', () => {
    const result = evaluateOverall(['Sign up', 'Forgot password?', 'Continue with Google'])
    expect(result.tooShort).toBe(true)
    expect(result.scores).toBeNull()
    expect(result.metrics).toBeNull()
  })

  it('scores only the layers that already passed the word floor', () => {
    const result = evaluateOverall(['Sign up', prose, 'Cancel'])
    expect(result.tooShort).toBe(false)
    expect(result.scores).toEqual(evaluateText(prose).scores)
  })
})
