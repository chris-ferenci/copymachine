import { countSyllables, isComplexWord } from './syllables'
import type { TextCounts } from './types'

const WORD_RE = /[A-Za-z]+(?:['’][A-Za-z]+)?/g

export function extractWords(text: string): string[] {
  return text.match(WORD_RE) ?? []
}

export function splitSentences(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim()
  if (!normalized || !/[A-Za-z]/.test(normalized)) return []
  return normalized
    .split(/(?:[.!?]+|\n+)\s*/)
    .map((part) => part.trim())
    .filter((part) => /[A-Za-z]/.test(part))
}

export function letterCount(word: string): number {
  return (word.match(/[A-Za-z]/g) ?? []).length
}

export function tokenize(text: string): TextCounts {
  const words = extractWords(text)
  const sentences = splitSentences(text)

  let syllables = 0
  let characters = 0
  let complexWords = 0
  let polysyllabicWords = 0
  let longWords = 0

  for (const word of words) {
    const letters = letterCount(word)
    const syllablesInWord = countSyllables(word)
    characters += letters
    syllables += syllablesInWord
    if (syllablesInWord >= 3) polysyllabicWords += 1
    if (isComplexWord(word)) complexWords += 1
    if (letters > 6) longWords += 1
  }

  return {
    words: words.length,
    sentences: sentences.length,
    syllables,
    characters,
    complexWords,
    polysyllabicWords,
    longWords,
  }
}
