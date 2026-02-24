/** Tách từ đơn giản (Unicode letters + numbers), bỏ qua stopwords tùy chọn */
const DEFAULT_STOP = new Set(
  "và với có là của trong để được cho từ trên các một này đó đã được đang hay hoặc nhưng mà thì nếu về tại bằng khi đến để the a an is are was were be been being have has had do does did will would could should may might must shall can need dare ought used to of in for on with at by from as into through during before after above below between under again further then once here there when where why how all each every both few more most other some such no nor not only own same so than too very just".split(
    " "
  )
)

/** Trả về bản sao stop words mặc định (để merge với từ loại trừ tùy chỉnh). */
export function getDefaultStopWords(): Set<string> {
  return new Set(DEFAULT_STOP)
}

export interface WordCount {
  word: string
  count: number
}

export function tokenize(text: string): string[] {
  const normalized = text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
  const words: string[] = []
  let current = ""
  for (let i = 0; i < normalized.length; i++) {
    const c = normalized[i]
    if (/[\p{L}\p{N}]/u.test(c)) {
      current += c
    } else {
      if (current.length > 0) words.push(current)
      current = ""
    }
  }
  if (current.length > 0) words.push(current)
  return words
}

export function countWords(
  words: string[],
  options?: { minLength?: number; stopWords?: Set<string> }
): WordCount[] {
  const minLen = options?.minLength ?? 2
  const stop = options?.stopWords ?? DEFAULT_STOP
  const map = new Map<string, number>()
  for (const w of words) {
    if (w.length < minLen || stop.has(w)) continue
    map.set(w, (map.get(w) ?? 0) + 1)
  }
  return Array.from(map.entries())
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
}

export function wordFrequencyFromText(
  text: string,
  options?: { minLength?: number; stopWords?: Set<string>; top?: number }
): WordCount[] {
  const words = tokenize(text)
  const counts = countWords(words, options)
  const top = options?.top ?? 100
  return counts.slice(0, top)
}
