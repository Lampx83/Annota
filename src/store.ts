import type { Source, Node, CodeRef, Memo, Folder, Annotation, CodeGroup } from "./types"

const STORAGE_KEYS = {
  sources: "annota_sources",
  folders: "annota_folders",
  nodes: "annota_nodes",
  codes: "annota_codes",
  memos: "annota_memos",
  annotations: "annota_annotations",
  codeGroups: "annota_code_groups",
  stopWords: "annota_stop_words",
} as const

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* ignore */
  }
}

function normalizeSource(s: Partial<Source> & { id: string; name: string; content: string; createdAt: string }): Source {
  return {
    ...s,
    folderId: s.folderId ?? null,
    metadata: s.metadata && typeof s.metadata === "object" ? s.metadata : {},
    type: s.type === "image" ? "image" : s.type === "pdf" ? "pdf" : "text",
    fileKey: s.fileKey ?? null,
    fileName: s.fileName ?? null,
    fileSize: s.fileSize ?? null,
  }
}

export function loadSources(): Source[] {
  const raw = loadJson<Source[]>(STORAGE_KEYS.sources, [])
  return raw.map(normalizeSource)
}

export function saveSources(sources: Source[]): void {
  saveJson(STORAGE_KEYS.sources, sources)
}

export function loadFolders(): Folder[] {
  return loadJson<Folder[]>(STORAGE_KEYS.folders, [])
}

export function saveFolders(folders: Folder[]): void {
  saveJson(STORAGE_KEYS.folders, folders)
}

export function loadNodes(): Node[] {
  return loadJson<Node[]>(STORAGE_KEYS.nodes, [])
}

export function saveNodes(nodes: Node[]): void {
  saveJson(STORAGE_KEYS.nodes, nodes)
}

export function loadCodes(): CodeRef[] {
  return loadJson<CodeRef[]>(STORAGE_KEYS.codes, [])
}

export function saveCodes(codes: CodeRef[]): void {
  saveJson(STORAGE_KEYS.codes, codes)
}

export function loadMemos(): Memo[] {
  return loadJson<Memo[]>(STORAGE_KEYS.memos, [])
}

export function saveMemos(memos: Memo[]): void {
  saveJson(STORAGE_KEYS.memos, memos)
}

export function loadAnnotations(): Annotation[] {
  return loadJson<Annotation[]>(STORAGE_KEYS.annotations, [])
}

export function saveAnnotations(annotations: Annotation[]): void {
  saveJson(STORAGE_KEYS.annotations, annotations)
}

export function loadCodeGroups(): CodeGroup[] {
  return loadJson<CodeGroup[]>(STORAGE_KEYS.codeGroups, [])
}

export function saveCodeGroups(codeGroups: CodeGroup[]): void {
  saveJson(STORAGE_KEYS.codeGroups, codeGroups)
}

/** Danh sách từ loại trừ (stop words) tùy chỉnh cho tần suất từ — mỗi phần tử một từ. */
export function loadStopWords(): string[] {
  const raw = loadJson<string[]>(STORAGE_KEYS.stopWords, [])
  return Array.isArray(raw) ? raw : []
}

export function saveStopWords(words: string[]): void {
  saveJson(STORAGE_KEYS.stopWords, words)
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
}
