const VOWEL_GROUPS = /[aeiouy]{1,2}/g

function lettersOnly(word: string): string {
  return word.toLowerCase().replace(/[^a-z]/g, '')
}

/**
 * English syllable heuristic used by many JS readability ports.
 * Vale CLI may differ slightly; tests lock this implementation.
 */
export function countSyllables(word: string): number {
  let w = lettersOnly(word)
  if (!w) return 0
  if (w.length <= 3) return 1

  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
  w = w.replace(/^y/, '')
  const groups = w.match(VOWEL_GROUPS)
  return Math.max(1, groups ? groups.length : 0)
}

/** Strip common inflectional suffixes before Gunning Fog complexity checks. */
export function stemForComplexity(word: string): string {
  const w = lettersOnly(word)
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3)
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`
  if (w.length > 3 && w.endsWith('es')) return w.slice(0, -2)
  if (w.length > 3 && w.endsWith('ed')) return w.slice(0, -2)
  return w
}

export function isComplexWord(word: string): boolean {
  const stem = stemForComplexity(word)
  return countSyllables(stem) >= 3
}
