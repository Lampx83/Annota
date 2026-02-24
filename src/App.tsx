import React, { useState, useCallback, useMemo, useEffect, useRef } from "react"
import {
  BookMarked,
  FileText,
  FolderTree,
  StickyNote,
  Search,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  ChevronRight,
  ChevronDown,
  Folder,
  FolderPlus,
  BarChart3,
  Cloud,
  Table2,
  Download,
  Hash,
  ListOrdered,
  Upload,
  CircleHelp,
  Copy,
  Filter,
} from "lucide-react"
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Treemap, RadialBarChart, RadialBar, Legend } from "recharts"
import type { Source, Node, CodeRef, Memo, TabId, Folder as FolderType, QueryKind, Annotation, CodeGroup, ScreeningStage, ScreeningDecision } from "./types"
import {
  loadSources,
  saveSources,
  loadFolders,
  saveFolders,
  loadNodes,
  saveNodes,
  loadCodes,
  saveCodes,
  loadMemos,
  saveMemos,
  loadAnnotations,
  saveAnnotations,
  loadCodeGroups,
  saveCodeGroups,
  loadStopWords,
  saveStopWords,
  generateId,
} from "./store"
import {
  getSampleFolders,
  getSampleSources,
  getSampleNodes,
  getSampleCodes,
  getSampleMemos,
  getSampleCodeGroups,
  getSampleAnnotations,
} from "./sample-data"
import { wordFrequencyFromText, getDefaultStopWords, type WordCount } from "./utils/wordFrequency"
import * as annotaApi from "./api"

const NODE_COLORS = [
  "#3b82f6",
  "#22c55e",
  "#eab308",
  "#ef4444",
  "#a855f7",
  "#ec4899",
  "#06b6d4",
  "#f97316",
]

function getNodeColor(index: number): string {
  return NODE_COLORS[index % NODE_COLORS.length]
}

/** Chuẩn hóa chuỗi để so sánh title (bỏ dấu, lowercase, gộp khoảng trắng). */
function normalizeForCompare(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
}

/** Tìm các cặp nguồn có thể trùng (cùng/similar title hoặc cùng nội dung). */
function findDuplicatePairs(sources: Source[]): [string, string][] {
  const pairs: [string, string][] = []
  const byNormalizedTitle = new Map<string, Source[]>()
  for (const src of sources) {
    const key = normalizeForCompare(src.name)
    if (!key) continue
    const list = byNormalizedTitle.get(key) ?? []
    list.push(src)
    byNormalizedTitle.set(key, list)
  }
  const seen = new Set<string>()
  const addPair = (a: string, b: string) => {
    const pairKey = a < b ? `${a}|${b}` : `${b}|${a}`
    if (seen.has(pairKey)) return
    seen.add(pairKey)
    pairs.push([a, b])
  }
  for (const list of byNormalizedTitle.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        addPair(list[i].id, list[j].id)
      }
    }
  }
  const contentHashes = new Map<string, Source[]>()
  for (const src of sources) {
    const content = src.content.trim().slice(0, 2000)
    if (!content) continue
    const key = content.length + ":" + content
    const list = contentHashes.get(key) ?? []
    list.push(src)
    contentHashes.set(key, list)
  }
  for (const list of contentHashes.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        addPair(list[i].id, list[j].id)
      }
    }
  }
  return pairs
}

export default function App() {
  const [sources, setSources] = useState<Source[]>(loadSources)
  const [folders, setFolders] = useState<FolderType[]>(loadFolders)
  const [nodes, setNodes] = useState<Node[]>(loadNodes)
  const [codes, setCodes] = useState<CodeRef[]>(loadCodes)
  const [annotations, setAnnotations] = useState<Annotation[]>(loadAnnotations)
  const [memos, setMemos] = useState<Memo[]>(loadMemos)
  const [sidebarTab, setSidebarTab] = useState<TabId>("sources")
  const [annotationText, setAnnotationText] = useState("")
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null)
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedMemoId, setSelectedMemoId] = useState<string | null>(null)
  const [mainView, setMainView] = useState<"source" | "query" | "visualization" | "screening" | "memo">("source")
  const [duplicatePairs, setDuplicatePairs] = useState<[string, string][]>([])
  const [showDuplicateModal, setShowDuplicateModal] = useState(false)
  const [queryKind, setQueryKind] = useState<QueryKind>("text")
  const [queryText, setQueryText] = useState("")
  const [queryResults, setQueryResults] = useState<CodeRef[]>([])
  const [wordFreqResults, setWordFreqResults] = useState<WordCount[]>([])
  const [codingQueryNodeIds, setCodingQueryNodeIds] = useState<string[]>([])
  const [codingQueryAnd, setCodingQueryAnd] = useState(true)
  const [codePopover, setCodePopover] = useState<{ x: number; y: number; displayText: string; fullText: string } | null>(null)
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null)
  const [editingNodeName, setEditingNodeName] = useState("")
  const [newItemName, setNewItemName] = useState("")
  const [autoCodeOpen, setAutoCodeOpen] = useState(false)
  const [autoCodeKeywords, setAutoCodeKeywords] = useState("")
  const [autoCodeNodeId, setAutoCodeNodeId] = useState<string | null>(null)
  const [newFolderName, setNewFolderName] = useState("")
  const [codeGroups, setCodeGroups] = useState<CodeGroup[]>(loadCodeGroups)
  const [stopWordsText, setStopWordsText] = useState(loadStopWords().join("\n"))
  const [selectedCodeGroupId, setSelectedCodeGroupId] = useState<string | null>(null)
  const [showCodingStripes, setShowCodingStripes] = useState(true)
  const [useBackend, setUseBackend] = useState(false)
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle")
  const [memoSearchText, setMemoSearchText] = useState("")
  const [nodeSearchText, setNodeSearchText] = useState("")
  const [mergeTargetId, setMergeTargetId] = useState<string | null>(null)
  const [uploadLoading, setUploadLoading] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const saveToBackendTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Đồng bộ từ backend khi mở app (nếu đã đăng nhập Portal)
  useEffect(() => {
    annotaApi.checkBackendAvailable().then((ok) => {
      if (!ok) return
      setUseBackend(true)
      annotaApi.loadData().then((data) => {
        setFolders(data.folders)
        setSources(
          data.sources.map((s) => {
            const meta = s.metadata && typeof s.metadata === "object" ? s.metadata : {}
            const stage = meta.screening_stage as Source["screeningStage"] | undefined
            const decision = meta.screening_decision as Source["screeningDecision"] | undefined
            return {
              ...s,
              type: (s.type === "image" ? "image" : s.type === "pdf" ? "pdf" : "text") as Source["type"],
              metadata: meta,
              screeningStage: stage && ["title_abstract", "full_text"].includes(stage) ? stage : null,
              screeningDecision: decision && ["included", "excluded", "maybe"].includes(decision) ? decision : null,
              screeningReason: meta.screening_reason ?? null,
            }
          })
        )
        setNodes(data.nodes)
        setCodes(
          (data.codes || []).map((c) => ({
            ...c,
            weight: c.weight ?? null,
            coderId: c.coderId ?? null,
          }))
        )
        setMemos(
          (data.memos || []).map((m) => ({
            ...m,
            memoType: (m.memoType && ["memo", "commentary", "theory"].includes(m.memoType) ? m.memoType : "memo") as Memo["memoType"],
          }))
        )
        if (Array.isArray(data.annotations) && data.annotations.length >= 0) {
          setAnnotations(data.annotations)
        }
      }).catch(() => setUseBackend(false))
    })
  }, [])

  useEffect(() => {
    saveSources(sources)
  }, [sources])
  useEffect(() => {
    saveFolders(folders)
  }, [folders])
  useEffect(() => {
    saveNodes(nodes)
  }, [nodes])
  useEffect(() => {
    saveCodes(codes)
  }, [codes])
  useEffect(() => {
    saveAnnotations(annotations)
  }, [annotations])
  useEffect(() => {
    saveMemos(memos)
  }, [memos])
  useEffect(() => {
    saveCodeGroups(codeGroups)
  }, [codeGroups])

  // Escape: đóng popover gán mã và modal mã hóa từ khóa
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      if (codePopover) setCodePopover(null)
      if (autoCodeOpen) setAutoCodeOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [codePopover, autoCodeOpen])

  // Đồng bộ lên backend (debounced) khi dùng Portal
  useEffect(() => {
    if (!useBackend) return
    if (saveToBackendTimerRef.current) clearTimeout(saveToBackendTimerRef.current)
    saveToBackendTimerRef.current = setTimeout(() => {
      setSaveStatus("saving")
      annotaApi
        .saveData({
          folders,
          sources,
          nodes,
          codes,
          memos,
          annotations,
        })
        .then(() => {
          setSaveStatus("saved")
          setTimeout(() => setSaveStatus("idle"), 2000)
        })
        .catch(() => {
          setUseBackend(false)
          setSaveStatus("error")
        })
    }, 800)
    return () => {
      if (saveToBackendTimerRef.current) clearTimeout(saveToBackendTimerRef.current)
    }
  }, [useBackend, folders, sources, nodes, codes, memos, annotations])

  const selectedSource = useMemo(
    () => sources.find((s) => s.id === selectedSourceId) ?? null,
    [sources, selectedSourceId]
  )

  const nodesByParent = useMemo(() => {
    const map = new Map<string | null, Node[]>()
    map.set(null, [])
    nodes.forEach((n) => {
      const key = n.parentId
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(n)
    })
    nodes.forEach((n) => {
      if (!map.has(n.id)) map.set(n.id, [])
    })
    return map
  }, [nodes])

  /** Mã đang dùng cho truy vấn (lọc theo nhóm mã nếu chọn) */
  const nodesForQuery = useMemo(() => {
    if (!selectedCodeGroupId) return nodes
    const group = codeGroups.find((g) => g.id === selectedCodeGroupId)
    if (!group || !group.nodeIds.length) return nodes
    const set = new Set(group.nodeIds)
    return nodes.filter((n) => set.has(n.id))
  }, [nodes, selectedCodeGroupId, codeGroups])

  /** Memo lọc theo tìm kiếm (tiêu đề + nội dung) */
  const filteredMemos = useMemo(() => {
    const q = memoSearchText.trim().toLowerCase()
    if (!q) return memos
    return memos.filter((m) => (m.title + " " + (m.content || "")).toLowerCase().includes(q))
  }, [memos, memoSearchText])

  /** Tập ID mã hiển thị trên cây khi tìm theo tên (rỗng = hiển thị tất cả) */
  const visibleNodeIds = useMemo(() => {
    const q = nodeSearchText.trim().toLowerCase()
    if (!q) return null
    const matching = nodes.filter((n) => n.name.toLowerCase().includes(q))
    const set = new Set<string>()
    const addWithAncestors = (id: string) => {
      set.add(id)
      const n = nodes.find((x) => x.id === id)
      if (n?.parentId) addWithAncestors(n.parentId)
    }
    matching.forEach((n) => addWithAncestors(n.id))
    return set
  }, [nodes, nodeSearchText])

  const runQuery = useCallback(() => {
    const q = queryText.trim().toLowerCase()
    if (!q) {
      setQueryResults([])
      return
    }
    const matched: CodeRef[] = []
    codes.forEach((c) => {
      if (c.excerpt.toLowerCase().includes(q)) matched.push(c)
    })
    setQueryResults(matched)
  }, [queryText, codes])

  const runWordFrequency = useCallback(() => {
    const scope = selectedSourceId ? sources.filter((s) => s.id === selectedSourceId) : sources
    const allText = scope.map((s) => s.content).join("\n")
    const stopSet = getDefaultStopWords()
    stopWordsText
      .split(/[\n,;]+/)
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean)
      .forEach((w) => stopSet.add(w))
    const result = wordFrequencyFromText(allText, {
      top: 80,
      minLength: 2,
      stopWords: stopSet,
    })
    setWordFreqResults(result)
  }, [sources, selectedSourceId, stopWordsText])

  const loadSampleData = useCallback(() => {
    if (!window.confirm("Tải dữ liệu mẫu sẽ thay thế toàn bộ dữ liệu hiện tại. Bạn có chắc?")) return
    const folders = getSampleFolders()
    const sources = getSampleSources()
    const nodes = getSampleNodes()
    const codes = getSampleCodes()
    const memos = getSampleMemos()
    const codeGroups = getSampleCodeGroups()
    const annotations = getSampleAnnotations()
    setFolders(folders)
    setSources(sources)
    setNodes(nodes)
    setCodes(codes)
    setMemos(memos)
    setCodeGroups(codeGroups)
    setAnnotations(annotations)
    saveFolders(folders)
    saveSources(sources)
    saveNodes(nodes)
    saveCodes(codes)
    saveMemos(memos)
    saveCodeGroups(codeGroups)
    saveAnnotations(annotations)
    setSelectedFolderId(folders[0]?.id ?? null)
    setSelectedSourceId(sources[0]?.id ?? null)
    setMainView("source")
  }, [])

  const runCodingQuery = useCallback(() => {
    if (codingQueryNodeIds.length === 0) {
      setQueryResults([])
      return
    }
    const set = new Set(codingQueryNodeIds)
    if (codingQueryAnd) {
      const bySource = new Map<string, Set<string>>()
      codes.forEach((c) => {
        if (!set.has(c.nodeId)) return
        if (!bySource.has(c.sourceId)) bySource.set(c.sourceId, new Set())
        bySource.get(c.sourceId)!.add(c.nodeId)
      })
      const matched: CodeRef[] = []
      bySource.forEach((nodeIds, _sid) => {
        if (codingQueryNodeIds.every((nid) => nodeIds.has(nid))) {
          codes.filter((c) => c.sourceId === _sid && set.has(c.nodeId)).forEach((c) => matched.push(c))
        }
      })
      setQueryResults(matched)
    } else {
      setQueryResults(codes.filter((c) => set.has(c.nodeId)))
    }
  }, [codes, codingQueryNodeIds, codingQueryAnd])

  const matrixData = useMemo(() => {
    const rows = sources.map((s) => s.id)
    const cols = nodesForQuery.map((n) => n.id)
    const grid: Record<string, number> = {}
    codes.forEach((c) => {
      if (!cols.includes(c.nodeId)) return
      const key = `${c.sourceId}\t${c.nodeId}`
      grid[key] = (grid[key] ?? 0) + 1
    })
    return { rows, cols, grid, sources, nodes: nodesForQuery }
  }, [sources, nodesForQuery, codes])

  const metadataKeysForCrosstab = useMemo(() => {
    const allKeys = new Set<string>()
    sources.forEach((s) => Object.keys(s.metadata || {}).forEach((k) => allKeys.add(k)))
    const base = ["participant", "date", "location"]
    return base.concat([...allKeys].filter((k) => !base.includes(k)).sort())
  }, [sources])

  const [crosstabAttrKey, setCrosstabAttrKey] = useState<string>("participant")

  const crosstabData = useMemo(() => {
    const key = crosstabAttrKey || "participant"
    const attrValues = new Set<string>()
    sources.forEach((s) => {
      const v = (s.metadata || {})[key]
      if (v != null && String(v).trim()) attrValues.add(String(v).trim())
    })
    const rows = Array.from(attrValues).sort()
    const cols = nodesForQuery.map((n) => n.id)
    const grid: Record<string, number> = {}
    codes.forEach((c) => {
      if (!cols.includes(c.nodeId)) return
      const source = sources.find((s) => s.id === c.sourceId)
      const attrVal = source ? String((source.metadata || {})[key] ?? "").trim() : ""
      if (!attrVal) return
      const k = `${attrVal}\t${c.nodeId}`
      grid[k] = (grid[k] ?? 0) + 1
    })
    return { rows, cols, grid, nodes: nodesForQuery }
  }, [sources, nodesForQuery, codes, crosstabAttrKey])

  /** Ma trận trùng mã (overlap): số đoạn văn bản cùng được gán hai mã (Quirkos/Atlas/MAXQDA) */
  const overlapData = useMemo(() => {
    const nodeIds = nodesForQuery.map((n) => n.id)
    const grid: Record<string, number> = {}
    const bySource = new Map<string, CodeRef[]>()
    codes.forEach((c) => {
      if (!nodeIds.includes(c.nodeId)) return
      if (!bySource.has(c.sourceId)) bySource.set(c.sourceId, [])
      bySource.get(c.sourceId)!.push(c)
    })
    bySource.forEach((refs) => {
      for (let i = 0; i < refs.length; i++) {
        for (let j = i; j < refs.length; j++) {
          const a = refs[i]
          const b = refs[j]
          const overlap = a.start < b.end && b.start < a.end
          if (!overlap) continue
          const key1 = `${a.nodeId}\t${b.nodeId}`
          const key2 = `${b.nodeId}\t${a.nodeId}`
          grid[key1] = (grid[key1] ?? 0) + 1
          if (key2 !== key1) grid[key2] = (grid[key2] ?? 0) + 1
        }
      }
    })
    return { nodeIds, grid, nodes: nodesForQuery }
  }, [codes, nodesForQuery])

  const nodeCountForChart = useMemo(() => {
    const count: Record<string, number> = {}
    codes.forEach((c) => {
      count[c.nodeId] = (count[c.nodeId] ?? 0) + 1
    })
    return nodes.map((n) => ({ name: n.name, count: count[n.id] ?? 0, fill: n.color ?? "#94a3b8" }))
  }, [nodes, codes])

  const runAutoCode = useCallback(() => {
    const keywords = autoCodeKeywords
      .split(/[\n,;]+/)
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean)
    if (keywords.length === 0 || !autoCodeNodeId) return
    const scope = selectedSourceId ? sources.filter((s) => s.id === selectedSourceId) : sources
    const newRefs: CodeRef[] = []
    scope.forEach((source) => {
      const content = source.content
      keywords.forEach((kw) => {
        let pos = 0
        while (true) {
          const i = content.toLowerCase().indexOf(kw, pos)
          if (i === -1) break
          const excerpt = content.slice(i, i + kw.length)
          newRefs.push({
            id: generateId(),
            sourceId: source.id,
            nodeId: autoCodeNodeId,
            start: i,
            end: i + excerpt.length,
            excerpt,
            createdAt: new Date().toISOString(),
          })
          pos = i + 1
        }
      })
    })
    setCodes((prev) => [...prev, ...newRefs])
    setAutoCodeOpen(false)
    setAutoCodeKeywords("")
    setAutoCodeNodeId(null)
  }, [autoCodeKeywords, autoCodeNodeId, selectedSourceId, sources])

  const exportCodingTable = useCallback(() => {
    const headers = ["Nguồn", "Mã", "Trích dẫn", "Vị trí", "Trọng số"]
    const rows = codes.map((c) => {
      const s = sources.find((x) => x.id === c.sourceId)
      const n = nodes.find((x) => x.id === c.nodeId)
      return [s?.name ?? "", n?.name ?? "", `"${(c.excerpt || "").replace(/"/g, '""')}"`, `${c.start}-${c.end}`, c.weight != null ? String(c.weight) : ""]
    })
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = "annota-bang-ma.csv"
    a.click()
    URL.revokeObjectURL(a.href)
  }, [codes, sources, nodes])

  const exportQuotes = useCallback(() => {
    const rows = codes.map((c) => {
      const s = sources.find((x) => x.id === c.sourceId)
      const n = nodes.find((x) => x.id === c.nodeId)
      return [s?.name ?? "", n?.name ?? "", (c.excerpt || "").replace(/"/g, '""')]
    })
    const csv = ["Nguồn,Mã,Trích dẫn", ...rows.map((r) => r.map((x) => `"${x}"`).join(","))].join("\n")
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = "annota-trich-dan.csv"
    a.click()
    URL.revokeObjectURL(a.href)
  }, [codes, sources, nodes])

  const addSource = useCallback(() => {
    const name = newItemName.trim() || `Nguồn ${sources.length + 1}`
    setSources((prev) => [
      ...prev,
      {
        id: generateId(),
        name,
        content: "",
        folderId: selectedFolderId,
        metadata: {},
        type: "text",
        createdAt: new Date().toISOString(),
      },
    ])
    setNewItemName("")
    setSidebarTab("sources")
  }, [newItemName, sources.length, selectedFolderId])

  const addFolder = useCallback(() => {
    const name = newFolderName.trim() || `Thư mục ${folders.length + 1}`
    setFolders((prev) => [
      ...prev,
      { id: generateId(), name, parentId: selectedFolderId, createdAt: new Date().toISOString() },
    ])
    setNewFolderName("")
  }, [newFolderName, folders.length, selectedFolderId])

  const deleteFolder = useCallback((id: string) => {
    if (!window.confirm("Xóa thư mục này? Nguồn trong thư mục sẽ không còn thuộc thư mục.")) return
    setFolders((prev) => prev.filter((f) => f.id !== id))
    setSources((prev) => prev.map((s) => (s.folderId === id ? { ...s, folderId: null } : s)))
    if (selectedFolderId === id) setSelectedFolderId(null)
  }, [selectedFolderId])

  const filteredSources = useMemo(() => {
    if (!selectedFolderId) return sources
    return sources.filter((s) => s.folderId === selectedFolderId)
  }, [sources, selectedFolderId])

  const addNode = useCallback(() => {
    const name = newItemName.trim() || `Mã ${nodes.length + 1}`
    const parentId = selectedNodeId
    setNodes((prev) => [
      ...prev,
      {
        id: generateId(),
        name,
        parentId,
        color: getNodeColor(nodes.length),
        createdAt: new Date().toISOString(),
      },
    ])
    setNewItemName("")
    setEditingNodeId(null)
  }, [newItemName, nodes.length, selectedNodeId])

  const deleteSource = useCallback((id: string) => {
    if (!window.confirm("Xóa nguồn này? Mã hóa và ghi chú gắn với nguồn sẽ bị xóa.")) return
    setSources((prev) => prev.filter((s) => s.id !== id))
    setCodes((prev) => prev.filter((c) => c.sourceId !== id))
    setAnnotations((prev) => prev.filter((a) => a.sourceId !== id))
    setMemos((prev) => prev.map((m) => (m.sourceId === id ? { ...m, sourceId: null } : m)))
    if (selectedSourceId === id) setSelectedSourceId(null)
  }, [selectedSourceId])

  const duplicateSource = useCallback((id: string) => {
    const src = sources.find((s) => s.id === id)
    if (!src) return
    const newId = generateId()
    const now = new Date().toISOString()
    const newSource: Source = {
      ...src,
      id: newId,
      name: (src.name.trim() || "Nguồn").replace(/(\s*\(\s*bản sao\s*\)\s*)*$/, "") + " (bản sao)",
      createdAt: now,
    }
    setSources((prev) => [...prev, newSource])
    setSelectedSourceId(newId)
    setSidebarTab("sources")
  }, [sources])

  const deleteNode = useCallback((id: string) => {
    if (!window.confirm("Xóa mã này và tất cả mã con? Các lần mã hóa gắn với chúng sẽ bị xóa.")) return
    const descendents = (parent: string): string[] => {
      const kids = nodes.filter((n) => n.parentId === parent).map((n) => n.id)
      return [parent, ...kids.flatMap(descendents)]
    }
    const ids = new Set(descendents(id))
    setNodes((prev) => prev.filter((n) => !ids.has(n.id)))
    setCodes((prev) => prev.filter((c) => !ids.has(c.nodeId)))
    setMemos((prev) => prev.map((m) => (m.nodeId && ids.has(m.nodeId) ? { ...m, nodeId: null } : m)))
    if (ids.has(selectedNodeId ?? "")) setSelectedNodeId(null)
  }, [nodes, selectedNodeId])

  const mergeNodeInto = useCallback((sourceId: string, targetId: string) => {
    if (sourceId === targetId) return
    const descendents = (parent: string): string[] => {
      const kids = nodes.filter((n) => n.parentId === parent).map((n) => n.id)
      return [parent, ...kids.flatMap(descendents)]
    }
    const idsToMerge = new Set(descendents(sourceId))
    if (idsToMerge.has(targetId)) return
    const targetNode = nodes.find((n) => n.id === targetId)
    const sourceNode = nodes.find((n) => n.id === sourceId)
    if (!targetNode || !sourceNode) return
    if (!window.confirm(`Gộp mã "${sourceNode.name}" (và mã con) vào "${targetNode.name}"? Tất cả mã hóa sẽ chuyển sang "${targetNode.name}", mã nguồn sẽ bị xóa.`)) return
    setCodes((prev) => prev.map((c) => (idsToMerge.has(c.nodeId) ? { ...c, nodeId: targetId } : c)))
    setNodes((prev) => prev.filter((n) => !idsToMerge.has(n.id)))
    setMemos((prev) => prev.map((m) => (m.nodeId && idsToMerge.has(m.nodeId) ? { ...m, nodeId: targetId } : m)))
    if (idsToMerge.has(selectedNodeId ?? "")) setSelectedNodeId(targetId)
  }, [nodes, selectedNodeId])

  const updateSource = useCallback(
    (id: string, patch: Partial<Pick<Source, "name" | "content" | "folderId" | "metadata" | "type" | "screeningStage" | "screeningDecision" | "screeningReason">>) => {
      setSources((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)))
    },
    []
  )

  const updateNode = useCallback((id: string, patch: Partial<Pick<Node, "name" | "description" | "color">>) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)))
  }, [])

  const [codeWeightInPopover, setCodeWeightInPopover] = useState("")

  const addCode = useCallback(
    (sourceId: string, nodeId: string, excerpt: string, weight?: number | null) => {
      const source = sources.find((s) => s.id === sourceId)
      if (!source) return
      const start = source.content.indexOf(excerpt)
      if (start === -1) return
      const end = start + excerpt.length
      setCodes((prev) => [
        ...prev,
        {
          id: generateId(),
          sourceId,
          nodeId,
          start,
          end,
          excerpt,
          createdAt: new Date().toISOString(),
          ...(weight != null && !Number.isNaN(weight) ? { weight } : {}),
        },
      ])
      setCodePopover(null)
      setCodeWeightInPopover("")
    },
    [sources]
  )

  const addCodeAtPopover = useCallback(
    (nodeId: string) => {
      if (!codePopover || !selectedSourceId) return
      const w = codeWeightInPopover.trim() ? parseFloat(codeWeightInPopover) : undefined
      addCode(selectedSourceId, nodeId, codePopover.fullText, w)
    },
    [codePopover, selectedSourceId, addCode, codeWeightInPopover]
  )

  const removeCode = useCallback((codeId: string) => {
    setCodes((prev) => prev.filter((c) => c.id !== codeId))
  }, [])

  const addAnnotation = useCallback(() => {
    if (!codePopover || !selectedSourceId || !annotationText.trim()) return
    const source = sources.find((s) => s.id === selectedSourceId)
    if (!source) return
    const start = source.content.indexOf(codePopover.fullText)
    if (start === -1) return
    setAnnotations((prev) => [
      ...prev,
      {
        id: generateId(),
        sourceId: selectedSourceId,
        start,
        end: start + codePopover.fullText.length,
        excerpt: codePopover.fullText.slice(0, 80) + (codePopover.fullText.length > 80 ? "…" : ""),
        text: annotationText.trim(),
        createdAt: new Date().toISOString(),
      },
    ])
    setAnnotationText("")
  }, [codePopover, selectedSourceId, annotationText, sources])

  const removeAnnotation = useCallback((id: string) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== id))
  }, [])

  const addMemo = useCallback(() => {
    const title = newItemName.trim() || "Memo mới"
    setMemos((prev) => [
      ...prev,
      {
        id: generateId(),
        title,
        content: "",
        sourceId: selectedSourceId,
        nodeId: selectedNodeId,
        memoType: "memo" as const,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ])
    setNewItemName("")
    setSidebarTab("memos")
  }, [newItemName, selectedSourceId, selectedNodeId])

  const updateMemo = useCallback((id: string, patch: Partial<Pick<Memo, "title" | "content" | "memoType">>) => {
    setMemos((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...patch, updatedAt: new Date().toISOString() } : m))
    )
  }, [])

  const deleteMemo = useCallback((id: string) => {
    if (!window.confirm("Xóa memo này?")) return
    setMemos((prev) => prev.filter((m) => m.id !== id))
    if (selectedMemoId === id) setSelectedMemoId(null)
  }, [selectedMemoId])

  const addCodeGroup = useCallback((name: string, nodeIds: string[]) => {
    setCodeGroups((prev) => [
      ...prev,
      { id: generateId(), name: name.trim() || "Nhóm mã", nodeIds, createdAt: new Date().toISOString() },
    ])
  }, [])
  const deleteCodeGroup = useCallback((id: string) => {
    setCodeGroups((prev) => prev.filter((g) => g.id !== id))
    setSelectedCodeGroupId((prev) => (prev === id ? null : prev))
  }, [])

  const handleTextSelect = useCallback(
    (sourceId: string, text: string) => {
      if (!text.trim()) return
      const source = sources.find((s) => s.id === sourceId)
      if (!source) return
      if (source.content.indexOf(text) === -1) return
      const rect = (document.getSelection()?.getRangeAt(0).getBoundingClientRect?.()) ?? null
      if (rect) {
        setCodePopover({
          x: rect.left,
          y: rect.bottom + 4,
          displayText: text.slice(0, 80) + (text.length > 80 ? "…" : ""),
          fullText: text,
        })
      }
    },
    [sources]
  )

  const createSummaryMemoFromSource = useCallback(
    (sourceId: string) => {
      const source = sources.find((s) => s.id === sourceId)
      if (!source) return
      const title = `Tóm tắt: ${source.name}`
      const newMemo: Memo = {
        id: generateId(),
        title,
        content: "",
        sourceId,
        nodeId: null,
        memoType: "memo",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      setMemos((prev) => [...prev, newMemo])
      setSelectedMemoId(newMemo.id)
      setSelectedSourceId(null)
      setMainView("memo")
    },
    [sources]
  )

  const exportForStatistics = useCallback(() => {
    const metaKeys = new Set<string>()
    sources.forEach((s) => Object.keys(s.metadata || {}).forEach((k) => metaKeys.add(k)))
    const keys = ["participant", "date", "location"].filter((k) => metaKeys.has(k)).concat([...metaKeys].filter((k) => !["participant", "date", "location"].includes(k)).sort())
    const headers = ["Nguồn", "Mã", "Trích dẫn", "Vị trí", ...keys]
    const escape = (x: string) => `"${String(x).replace(/"/g, '""')}"`
    const rows = codes.map((c) => {
      const s = sources.find((x) => x.id === c.sourceId)
      const n = nodes.find((x) => x.id === c.nodeId)
      const meta = s?.metadata || {}
      const rest = keys.map((k) => meta[k] ?? "")
      return [s?.name ?? "", n?.name ?? "", c.excerpt ?? "", `${c.start}-${c.end}`, ...rest]
    })
    const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n")
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = "annota-xuat-thong-ke.csv"
    a.click()
    URL.revokeObjectURL(a.href)
  }, [codes, sources, nodes])

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-950 text-slate-900 dark:text-gray-100 flex flex-col">
      <header className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-gray-800 bg-white dark:bg-gray-900 shrink-0">
        <BookMarked className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
        <div>
          <h1 className="text-xl font-bold text-slate-800 dark:text-gray-100">Annota</h1>
          <p className="text-xs text-slate-500 dark:text-gray-400">Phân tích dữ liệu định tính</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={loadSampleData}
            className="px-3 py-1.5 rounded-lg text-sm font-medium bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 flex items-center gap-1.5 hover:bg-amber-200 dark:hover:bg-amber-800/50 border border-amber-300 dark:border-amber-700"
            title="Tải ví dụ mẫu để dùng ngay"
          >
            <FileText className="h-4 w-4" /> Ví dụ mẫu
          </button>
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-slate-300 dark:hover:bg-gray-600"
            title="Hướng dẫn sử dụng"
          >
            <CircleHelp className="h-4 w-4" /> Hướng dẫn
          </button>
          {(["source", "query", "visualization"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setMainView(v)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${mainView === v ? "bg-emerald-600 text-white" : "bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-gray-300"}`}
            >
              {v === "source" ? "Nguồn" : v === "query" ? "Truy vấn" : "Trực quan"}
            </button>
          ))}
          <div className="relative group">
            <button
              type="button"
              className="px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-gray-300 flex items-center gap-1"
            >
              <Download className="h-4 w-4" /> Xuất
            </button>
            <div className="absolute right-0 top-full mt-1 py-1 bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible z-10 min-w-[160px]">
              <button
                type="button"
                onClick={exportCodingTable}
                className="w-full text-left px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-gray-800"
              >
                Bảng mã hóa (CSV)
              </button>
              <button
                type="button"
                onClick={exportQuotes}
                className="w-full text-left px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-gray-800"
              >
                Trích dẫn (CSV)
              </button>
              <button
                type="button"
                onClick={exportForStatistics}
                className="w-full text-left px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-gray-800"
              >
                Xuất cho XLSTAT/SPSS/Excel (CSV)
              </button>
            </div>
          </div>
        </div>
      </header>

      {useBackend && saveStatus !== "idle" && (
        <div
          className={`px-4 py-1.5 text-sm font-medium flex items-center justify-center gap-2 ${
            saveStatus === "saving" ? "bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200" :
            saveStatus === "saved" ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200" :
            "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200"
          }`}
          role="status"
          aria-live="polite"
        >
          {saveStatus === "saving" && "Đang lưu…"}
          {saveStatus === "saved" && "Đã lưu."}
          {saveStatus === "error" && "Lỗi lưu. Kiểm tra kết nối."}
        </div>
      )}

      {guideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setGuideOpen(false)}>
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-lg w-full max-h-[85vh] overflow-hidden border border-slate-200 dark:border-gray-700 flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-slate-800 dark:text-gray-100 flex items-center gap-2">
                <CircleHelp className="h-5 w-5 text-emerald-600" /> Hướng dẫn sử dụng Annota
              </h2>
              <button type="button" onClick={() => setGuideOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-gray-800 text-slate-600 dark:text-gray-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto px-4 py-3 text-sm text-slate-700 dark:text-gray-300 space-y-3">
              <p><strong>Annota</strong> giúp phân tích dữ liệu định tính: quản lý nguồn, mã hóa, truy vấn và trực quan hóa.</p>
              <p>Nhấn <strong>Ví dụ mẫu</strong> trên thanh công cụ để tải sẵn dữ liệu mẫu (phỏng vấn, mã, memo) và thử các tính năng ngay mà không cần nhập dữ liệu.</p>
              <div>
                <h3 className="font-medium text-slate-800 dark:text-gray-100 mb-1">Nguồn &amp; Mã</h3>
                <ul className="list-disc pl-4 space-y-0.5">
                  <li><strong>Nguồn:</strong> Tạo thư mục, thêm tài liệu (văn bản hoặc tải file PDF/Word). Gắn metadata nếu cần.</li>
                  <li><strong>Mã (nodes):</strong> Tạo cây mã/chủ đề, tùy màu. Chọn đoạn văn trong nguồn → gán vào mã (popover).</li>
                  <li><strong>Mã hóa tự động:</strong> Nhập từ khóa → chọn mã → chạy mã hóa theo từ khóa.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-medium text-slate-800 dark:text-gray-100 mb-1">Truy vấn &amp; Trực quan</h3>
                <ul className="list-disc pl-4 space-y-0.5">
                  <li><strong>Truy vấn:</strong> Chọn nhiều mã → tìm nội dung (Và/Hoặc). Ma trận mã, crosstab theo thuộc tính.</li>
                  <li><strong>Trực quan:</strong> Biểu đồ cột, pie, word cloud, v.v.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-medium text-slate-800 dark:text-gray-100 mb-1">Xuất &amp; Lưu trữ</h3>
                <p className="mb-0">Dùng menu <strong>Xuất</strong> để tải CSV (bảng mã hóa, trích dẫn, xuất cho XLSTAT/SPSS). Có backend thì dữ liệu đồng bộ PostgreSQL; không backend thì lưu trên trình duyệt (localStorage).</p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <aside className="w-64 border-r border-slate-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex flex-col shrink-0">
          <div className="flex border-b border-slate-200 dark:border-gray-800">
            {(["sources", "nodes", "memos"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSidebarTab(tab)}
                className={`flex-1 flex items-center justify-center gap-1 py-2 text-sm ${sidebarTab === tab ? "border-b-2 border-emerald-600 text-emerald-600 dark:text-emerald-400 font-medium" : "text-slate-600 dark:text-gray-400"}`}
              >
                {tab === "sources" && <FileText className="h-4 w-4" />}
                {tab === "nodes" && <FolderTree className="h-4 w-4" />}
                {tab === "memos" && <StickyNote className="h-4 w-4" />}
                {tab === "sources" ? "Nguồn" : tab === "nodes" ? "Mã" : "Memo"}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-auto p-2">
            {sidebarTab === "sources" && (
              <>
                <div className="flex gap-1 mb-1">
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addFolder()}
                    placeholder="Thư mục mới..."
                    className="flex-1 px-2 py-1.5 text-sm border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
                  />
                  <button type="button" onClick={addFolder} className="p-1.5 rounded bg-slate-500 text-white" title="Thêm thư mục">
                    <FolderPlus className="h-4 w-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFolderId(null)}
                  className={`w-full flex items-center gap-1.5 px-2 py-1.5 rounded text-sm mb-1 ${selectedFolderId === null ? "bg-slate-200 dark:bg-gray-700" : "hover:bg-slate-100 dark:hover:bg-gray-800"}`}
                >
                  <Folder className="h-4 w-4" /> Tất cả
                </button>
                {folders.map((f) => (
                  <div key={f.id} className="flex items-center group mb-0.5">
                    <button
                      type="button"
                      onClick={() => setSelectedFolderId(f.id)}
                      className={`flex-1 text-left flex items-center gap-1.5 px-2 py-1.5 rounded text-sm truncate ${selectedFolderId === f.id ? "bg-emerald-100 dark:bg-emerald-900/40" : "hover:bg-slate-100 dark:hover:bg-gray-800"}`}
                    >
                      <Folder className="h-3.5 w-3.5 shrink-0" /> {f.name}
                    </button>
                    <button type="button" onClick={() => deleteFolder(f.id)} className="p-1 opacity-0 group-hover:opacity-100 text-red-600 rounded">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {useBackend && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.txt,.docx,.doc"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                    <div className="flex flex-col gap-1 mt-2 mb-1">
                      <button
                        type="button"
                        disabled={uploadLoading}
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center justify-center gap-1.5 w-full px-2 py-2 text-sm rounded border border-slate-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-slate-700 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-gray-700 disabled:opacity-50"
                      >
                        <Upload className="h-4 w-4" />
                        {uploadLoading ? "Đang tải..." : "Tải file lên (PDF, Word, TXT)"}
                      </button>
                      {uploadError && <p className="text-xs text-red-600 dark:text-red-400">{uploadError}</p>}
                    </div>
                  </>
                )}
                <div className="flex gap-1 mt-2 mb-1">
                  <input
                    type="text"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addSource()}
                    placeholder="Tên nguồn..."
                    className="flex-1 px-2 py-1.5 text-sm border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
                  />
                  <button type="button" onClick={addSource} className="p-1.5 rounded bg-emerald-600 text-white" aria-label="Thêm nguồn">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <ul className="space-y-0.5">
                  {filteredSources.map((s) => (
                    <li key={s.id} className="flex items-center group">
                      <button
                        type="button"
                        onClick={() => { setSelectedSourceId(s.id); setSelectedMemoId(null) }}
                        className={`flex-1 text-left px-2 py-1.5 rounded text-sm truncate ${selectedSourceId === s.id ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200" : "hover:bg-slate-100 dark:hover:bg-gray-800"}`}
                      >
                        {s.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateSource(s.id)}
                        className="p-1 opacity-0 group-hover:opacity-100 text-slate-500 hover:bg-slate-100 dark:hover:bg-gray-700 rounded"
                        title="Nhân bản nguồn"
                        aria-label="Nhân bản nguồn"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSource(s.id)}
                        className="p-1 opacity-0 group-hover:opacity-100 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {sidebarTab === "nodes" && (
              <>
                <div className="flex gap-1 mb-2">
                  <input
                    type="text"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addNode()}
                    placeholder="Tên mã (node)..."
                    className="flex-1 px-2 py-1.5 text-sm border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
                  />
                  <button type="button" onClick={addNode} className="p-1.5 rounded bg-emerald-600 text-white">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <NodeTreeList
                  parentId={null}
                  nodesByParent={nodesByParent}
                  nodes={nodes}
                  selectedNodeId={selectedNodeId}
                  onSelect={setSelectedNodeId}
                  onDelete={deleteNode}
                  onStartEdit={(id, name) => {
                    setEditingNodeId(id)
                    setEditingNodeName(name)
                  }}
                  onSaveEdit={(id) => {
                    if (editingNodeName.trim()) updateNode(id, { name: editingNodeName.trim() })
                    setEditingNodeId(null)
                    setEditingNodeName("")
                  }}
                  onCancelEdit={() => {
                    setEditingNodeId(null)
                    setEditingNodeName("")
                  }}
                  editingNodeId={editingNodeId}
                  editingNodeName={editingNodeName}
                  onEditingNodeNameChange={setEditingNodeName}
                />
                {selectedNodeId && (() => {
                  const descendants = (parent: string): string[] => {
                    const kids = nodes.filter((n) => n.parentId === parent).map((n) => n.id)
                    return [parent, ...kids.flatMap(descendants)]
                  }
                  const excludeIds = new Set(descendants(selectedNodeId))
                  const mergeTargetOptions = nodes.filter((n) => !excludeIds.has(n.id))
                  if (mergeTargetOptions.length === 0) return null
                  return (
                    <div className="mt-3 pt-3 border-t border-slate-200 dark:border-gray-700">
                      <p className="text-xs font-medium text-slate-500 dark:text-gray-400 mb-1">Gộp mã này vào</p>
                      <div className="flex gap-1">
                        <select
                          value={mergeTargetId ?? ""}
                          onChange={(e) => setMergeTargetId(e.target.value || null)}
                          className="flex-1 min-w-0 px-2 py-1.5 text-sm border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
                        >
                          <option value="">-- Chọn mã đích --</option>
                          {mergeTargetOptions.map((n) => (
                            <option key={n.id} value={n.id}>{n.name}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!mergeTargetId}
                          onClick={() => mergeTargetId && mergeNodeInto(selectedNodeId, mergeTargetId) && setMergeTargetId(null)}
                          className="px-2 py-1.5 text-sm rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 hover:bg-amber-200 dark:hover:bg-amber-800/60 disabled:opacity-50"
                        >
                          Gộp
                        </button>
                      </div>
                    </div>
                  )
                })()}
              </>
            )}

            {sidebarTab === "memos" && (
              <>
                <div className="flex gap-1 mb-2">
                  <input
                    type="text"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addMemo()}
                    placeholder="Tiêu đề memo..."
                    className="flex-1 px-2 py-1.5 text-sm border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
                    aria-label="Tiêu đề memo mới"
                  />
                  <button type="button" onClick={addMemo} className="p-1.5 rounded bg-emerald-600 text-white" aria-label="Thêm memo">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <input
                  type="text"
                  value={memoSearchText}
                  onChange={(e) => setMemoSearchText(e.target.value)}
                  placeholder="Tìm trong memo (tiêu đề, nội dung)..."
                  className="w-full mb-2 px-2 py-1.5 text-sm border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
                  aria-label="Tìm memo"
                />
                <ul className="space-y-1">
                  {filteredMemos.map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => { setSelectedMemoId(m.id); setSelectedSourceId(null); setMainView("memo") }}
                        className={`w-full text-left px-2 py-1.5 rounded text-sm truncate ${selectedMemoId === m.id ? "bg-emerald-100 dark:bg-emerald-900/40" : "hover:bg-slate-100 dark:hover:bg-gray-800"}`}
                      >
                        {m.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 flex flex-col min-w-0">
          {mainView === "query" ? (
            <QueryPanel
              queryKind={queryKind}
              setQueryKind={setQueryKind}
              queryText={queryText}
              setQueryText={setQueryText}
              runQuery={runQuery}
              runWordFrequency={runWordFrequency}
              runCodingQuery={runCodingQuery}
              queryResults={queryResults}
              wordFreqResults={wordFreqResults}
              codingQueryNodeIds={codingQueryNodeIds}
              setCodingQueryNodeIds={setCodingQueryNodeIds}
              codingQueryAnd={codingQueryAnd}
              setCodingQueryAnd={setCodingQueryAnd}
              nodes={nodesForQuery}
              sources={sources}
              codes={codes}
              matrixData={matrixData}
              crosstabAttrKey={crosstabAttrKey}
              setCrosstabAttrKey={setCrosstabAttrKey}
              crosstabData={crosstabData}
              metadataKeysForCrosstab={metadataKeysForCrosstab}
              codeGroups={codeGroups}
              setCodeGroups={setCodeGroups}
              selectedCodeGroupId={selectedCodeGroupId}
              setSelectedCodeGroupId={setSelectedCodeGroupId}
              overlapData={overlapData}
              stopWordsText={stopWordsText}
              setStopWordsText={setStopWordsText}
              onSaveStopWords={() => saveStopWords(stopWordsText.split(/[\n,;]+/).map((w) => w.trim().toLowerCase()).filter(Boolean))}
              allNodes={nodes}
              addCodeGroup={addCodeGroup}
              deleteCodeGroup={deleteCodeGroup}
            />
          ) : mainView === "screening" ? (
            <ScreeningPanel
              sources={sources}
              updateSource={updateSource}
              duplicatePairs={duplicatePairs}
              onFindDuplicates={() => {
                const pairs = findDuplicatePairs(sources)
                setDuplicatePairs(pairs)
                setShowDuplicateModal(true)
              }}
              showDuplicateModal={showDuplicateModal}
              onCloseDuplicateModal={() => { setShowDuplicateModal(false); setDuplicatePairs([]) }}
            />
          ) : mainView === "visualization" ? (
            <VisualizationPanel
              nodeCountForChart={nodeCountForChart}
              wordFreqResults={wordFreqResults}
              runWordFrequency={runWordFrequency}
              matrixData={matrixData}
              crosstabData={crosstabData}
              crosstabAttrKey={crosstabAttrKey}
              overlapData={overlapData}
              nodes={nodes}
              sources={sources}
              codes={codes}
            />
          ) : mainView === "memo" && selectedMemoId ? (
            (() => {
              const selMemo = memos.find((m) => m.id === selectedMemoId)
              return selMemo ? (
                <MemoDetailView
                  memo={selMemo}
                  onUpdate={updateMemo}
                  onClose={() => { setSelectedMemoId(null); setMainView("source") }}
                />
              ) : (
                <div className="flex-1 flex items-center justify-center text-slate-500">Memo không tồn tại.</div>
              )
            })()
          ) : selectedSource ? (
            <DocumentView
              source={selectedSource}
              codes={codes.filter((c) => c.sourceId === selectedSource.id)}
              annotations={annotations.filter((a) => a.sourceId === selectedSource.id)}
              nodes={nodes}
              folders={folders}
              onUpdateContent={(content) => updateSource(selectedSource.id, { content })}
              onUpdateSource={(patch) => updateSource(selectedSource.id, patch)}
              onTextSelect={(text) => handleTextSelect(selectedSource.id, text)}
              onRemoveCode={removeCode}
              onRemoveAnnotation={removeAnnotation}
              onOpenAutoCode={() => setAutoCodeOpen(true)}
              onCreateSummaryMemo={() => createSummaryMemoFromSource(selectedSource.id)}
              fileDownloadUrl={selectedSource.fileKey && useBackend ? annotaApi.getDownloadUrl(selectedSource.fileKey) : undefined}
              showCodingStripes={showCodingStripes}
              onToggleCodingStripes={() => setShowCodingStripes((v) => !v)}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-500 dark:text-gray-400">
              <div className="text-center">
                <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>Chọn một nguồn bên trái hoặc thêm nguồn mới.</p>
                <p className="text-sm mt-1">Chọn đoạn văn trong nguồn để gán mã (code).</p>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Code popover: chọn node để gán mã */}
      {codePopover && selectedSourceId && (
        <div
          className="fixed z-50 min-w-[200px] max-w-sm rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-lg p-2"
          style={{ left: codePopover.x, top: codePopover.y }}
        >
          <p className="text-xs text-slate-500 dark:text-gray-400 mb-2 truncate">"{codePopover.displayText}"</p>
          <p className="text-xs font-medium text-slate-700 dark:text-gray-300 mb-2">Gán vào mã:</p>
          <div className="max-h-48 overflow-auto space-y-0.5">
            {nodes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => addCodeAtPopover(n.id)}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-left text-sm hover:bg-slate-100 dark:hover:bg-gray-800"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: n.color ?? "#94a3b8" }}
                />
                {n.name}
              </button>
            ))}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <label className="text-xs text-slate-500">Trọng số (tùy chọn):</label>
            <input
              type="number"
              value={codeWeightInPopover}
              onChange={(e) => setCodeWeightInPopover(e.target.value)}
              placeholder="—"
              className="w-16 px-1.5 py-1 text-sm border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
            />
          </div>
          <div className="mt-2 pt-2 border-t border-slate-200 dark:border-gray-700">
            <p className="text-xs font-medium text-slate-700 dark:text-gray-300 mb-1">Ghi chú (annotation):</p>
            <textarea
              value={annotationText}
              onChange={(e) => setAnnotationText(e.target.value)}
              placeholder="Thêm ghi chú cho đoạn đã chọn..."
              className="w-full min-h-[60px] px-2 py-1.5 text-sm border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 resize-none"
            />
            <button
              type="button"
              onClick={addAnnotation}
              disabled={!annotationText.trim()}
              className="mt-1 w-full py-1.5 text-sm bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 rounded disabled:opacity-50"
            >
              Lưu ghi chú
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCodePopover(null)}
            className="mt-2 w-full flex items-center justify-center gap-1 py-1 text-xs text-slate-500"
          >
            <X className="h-3 w-3" /> Đóng
          </button>
        </div>
      )}

      {/* Modal: Mã hóa tự động theo từ khóa */}
      {autoCodeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setAutoCodeOpen(false)}>
          <div
            className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-md w-full mx-4 p-4 border border-slate-200 dark:border-gray-700"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-semibold text-lg mb-3">Mã hóa theo từ khóa</h3>
            <p className="text-sm text-slate-500 dark:text-gray-400 mb-2">
              Nhập từ hoặc cụm từ (mỗi dòng một từ). Sẽ tìm và gán vào mã đã chọn.
            </p>
            <textarea
              value={autoCodeKeywords}
              onChange={(e) => setAutoCodeKeywords(e.target.value)}
              placeholder="ví dụ:&#10;hài lòng&#10;không hài lòng&#10;chất lượng"
              className="w-full h-24 px-3 py-2 border border-slate-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm mb-3"
            />
            <label className="block text-sm font-medium mb-1">Gán vào mã:</label>
            <select
              value={autoCodeNodeId ?? ""}
              onChange={(e) => setAutoCodeNodeId(e.target.value || null)}
              className="w-full px-3 py-2 border border-slate-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 mb-4"
            >
              <option value="">-- Chọn mã --</option>
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>{n.name}</option>
              ))}
            </select>
            <p className="text-xs text-slate-500 mb-4">
              {selectedSourceId ? "Áp dụng cho nguồn đang chọn." : "Áp dụng cho tất cả nguồn."}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setAutoCodeOpen(false); setAutoCodeKeywords(""); setAutoCodeNodeId(null) }}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-gray-600"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={runAutoCode}
                disabled={!autoCodeKeywords.trim() || !autoCodeNodeId}
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg disabled:opacity-50"
              >
                Chạy mã hóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ScreeningPanel({
  sources,
  updateSource,
  duplicatePairs,
  onFindDuplicates,
  showDuplicateModal,
  onCloseDuplicateModal,
}: {
  sources: Source[]
  updateSource: (id: string, patch: Partial<Pick<Source, "screeningStage" | "screeningDecision" | "screeningReason">>) => void
  duplicatePairs: [string, string][]
  onFindDuplicates: () => void
  showDuplicateModal: boolean
  onCloseDuplicateModal: () => void
}) {
  const stageOptions: { value: ScreeningStage | ""; label: string }[] = [
    { value: "", label: "—" },
    { value: "title_abstract", label: "Title/Abstract" },
    { value: "full_text", label: "Full-text" },
  ]
  const decisionOptions: { value: ScreeningDecision | ""; label: string }[] = [
    { value: "", label: "—" },
    { value: "included", label: "Included" },
    { value: "excluded", label: "Excluded" },
    { value: "maybe", label: "Maybe" },
  ]
  const total = sources.length
  const withTitleAbstract = sources.filter((s) => s.screeningStage === "title_abstract" || s.screeningStage === "full_text").length
  const excludedTitleAbstract = sources.filter((s) => s.screeningStage === "title_abstract" && s.screeningDecision === "excluded").length
  const withFullText = sources.filter((s) => s.screeningStage === "full_text").length
  const excludedFullText = sources.filter((s) => s.screeningStage === "full_text" && s.screeningDecision === "excluded").length
  const included = sources.filter((s) => s.screeningDecision === "included").length

  return (
    <div className="flex-1 flex flex-col min-h-0 p-4 overflow-auto">
      <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
        <h2 className="text-lg font-semibold text-slate-800 dark:text-gray-100 flex items-center gap-2">
          <Filter className="h-5 w-5 text-emerald-600" /> Sàng lọc (Systematic review)
        </h2>
        <button
          type="button"
          onClick={onFindDuplicates}
          className="px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-gray-300 hover:bg-slate-300 dark:hover:bg-gray-600 flex items-center gap-2"
        >
          <Hash className="h-4 w-4" /> Tìm nguồn trùng lặp
        </button>
      </div>

      <div className="mb-6 p-4 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/50">
        <h3 className="text-sm font-medium text-slate-700 dark:text-gray-300 mb-3">Sơ đồ PRISMA (tóm tắt)</h3>
        <div className="flex flex-wrap gap-4 items-center text-sm">
          <div className="px-3 py-2 rounded-lg bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-600">
            <span className="text-slate-500 dark:text-gray-400">Bản ghi xác định</span>
            <div className="font-semibold text-slate-800 dark:text-gray-100">{total}</div>
          </div>
          <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
          <div className="px-3 py-2 rounded-lg bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-600">
            <span className="text-slate-500 dark:text-gray-400">Sàng lọc title/abstract</span>
            <div className="font-semibold text-slate-800 dark:text-gray-100">Đã sàng: {withTitleAbstract}</div>
            <div className="text-amber-600 dark:text-amber-400">Loại: {excludedTitleAbstract}</div>
          </div>
          <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
          <div className="px-3 py-2 rounded-lg bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-600">
            <span className="text-slate-500 dark:text-gray-400">Đánh giá full-text</span>
            <div className="font-semibold text-slate-800 dark:text-gray-100">Đã đánh giá: {withFullText}</div>
            <div className="text-amber-600 dark:text-amber-400">Loại: {excludedFullText}</div>
          </div>
          <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
          <div className="px-3 py-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 border border-emerald-300 dark:border-emerald-700">
            <span className="text-slate-600 dark:text-gray-300">Nghiên cứu included</span>
            <div className="font-semibold text-emerald-800 dark:text-emerald-200">{included}</div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-gray-700 overflow-hidden bg-white dark:bg-gray-900">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800">
                <th className="text-left py-2 px-3 font-medium text-slate-700 dark:text-gray-300">Nguồn</th>
                <th className="text-left py-2 px-3 font-medium text-slate-700 dark:text-gray-300">Giai đoạn</th>
                <th className="text-left py-2 px-3 font-medium text-slate-700 dark:text-gray-300">Quyết định</th>
                <th className="text-left py-2 px-3 font-medium text-slate-700 dark:text-gray-300">Lý do loại trừ</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => (
                <tr key={s.id} className="border-b border-slate-100 dark:border-gray-800 hover:bg-slate-50 dark:hover:bg-gray-800/50">
                  <td className="py-2 px-3 text-slate-800 dark:text-gray-200 truncate max-w-[200px]" title={s.name}>{s.name}</td>
                  <td className="py-2 px-3">
                    <select
                      value={s.screeningStage ?? ""}
                      onChange={(e) => updateSource(s.id, { screeningStage: (e.target.value || null) as ScreeningStage | null })}
                      className="px-2 py-1 rounded border border-slate-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-slate-800 dark:text-gray-200 text-xs"
                    >
                      {stageOptions.map((o) => (
                        <option key={o.value || "empty"} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 px-3">
                    <select
                      value={s.screeningDecision ?? ""}
                      onChange={(e) => updateSource(s.id, { screeningDecision: (e.target.value || null) as ScreeningDecision | null })}
                      className="px-2 py-1 rounded border border-slate-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-slate-800 dark:text-gray-200 text-xs"
                    >
                      {decisionOptions.map((o) => (
                        <option key={o.value || "empty"} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="text"
                      value={s.screeningReason ?? ""}
                      onChange={(e) => updateSource(s.id, { screeningReason: e.target.value || null })}
                      placeholder="Khi Excluded..."
                      className="w-full min-w-[120px] px-2 py-1 rounded border border-slate-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-slate-800 dark:text-gray-200 text-xs"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showDuplicateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onCloseDuplicateModal}>
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-lg w-full max-h-[80vh] overflow-hidden border border-slate-200 dark:border-gray-700 flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-gray-800">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-gray-100">Nguồn có thể trùng lặp</h3>
              <button type="button" onClick={onCloseDuplicateModal} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-gray-800 text-slate-600 dark:text-gray-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4">
              {duplicatePairs.length === 0 ? (
                <p className="text-sm text-slate-600 dark:text-gray-400">Không tìm thấy cặp trùng (theo title hoặc nội dung).</p>
              ) : (
                <ul className="space-y-2">
                  {duplicatePairs.map(([id1, id2], i) => {
                    const s1 = sources.find((s) => s.id === id1)
                    const s2 = sources.find((s) => s.id === id2)
                    return (
                      <li key={`${id1}-${id2}-${i}`} className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700">
                        <span className="text-slate-600 dark:text-gray-300 truncate flex-1" title={s1?.name}>{s1?.name ?? id1}</span>
                        <span className="text-slate-400">↔</span>
                        <span className="text-slate-600 dark:text-gray-300 truncate flex-1" title={s2?.name}>{s2?.name ?? id2}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <div className="px-4 py-3 border-t border-slate-200 dark:border-gray-800">
              <p className="text-xs text-slate-500 dark:text-gray-400 mb-2">Xem và xử lý thủ công (gộp hoặc đánh dấu) trong danh sách nguồn.</p>
              <button type="button" onClick={onCloseDuplicateModal} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium">
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function QueryPanel({
  queryKind,
  setQueryKind,
  queryText,
  setQueryText,
  runQuery,
  runWordFrequency,
  runCodingQuery,
  queryResults,
  wordFreqResults,
  codingQueryNodeIds,
  setCodingQueryNodeIds,
  codingQueryAnd,
  setCodingQueryAnd,
  nodes,
  sources,
  codes,
  matrixData,
  crosstabAttrKey,
  setCrosstabAttrKey,
  crosstabData,
  metadataKeysForCrosstab,
  codeGroups,
  setCodeGroups,
  selectedCodeGroupId,
  setSelectedCodeGroupId,
  overlapData,
  stopWordsText,
  setStopWordsText,
  onSaveStopWords,
}: {
  queryKind: QueryKind
  setQueryKind: (k: QueryKind) => void
  queryText: string
  setQueryText: (s: string) => void
  runQuery: () => void
  runWordFrequency: () => void
  runCodingQuery: () => void
  queryResults: CodeRef[]
  wordFreqResults: WordCount[]
  codingQueryNodeIds: string[]
  setCodingQueryNodeIds: (ids: string[]) => void
  codingQueryAnd: boolean
  setCodingQueryAnd: (v: boolean) => void
  nodes: Node[]
  allNodes: Node[]
  sources: Source[]
  codes: CodeRef[]
  matrixData: { rows: string[]; cols: string[]; grid: Record<string, number>; sources: Source[]; nodes: Node[] }
  crosstabAttrKey: string
  setCrosstabAttrKey: (k: string) => void
  crosstabData: { rows: string[]; cols: string[]; grid: Record<string, number>; nodes: Node[] }
  metadataKeysForCrosstab: string[]
  codeGroups: CodeGroup[]
  setCodeGroups: (g: CodeGroup[]) => void
  selectedCodeGroupId: string | null
  setSelectedCodeGroupId: (id: string | null) => void
  overlapData: { nodeIds: string[]; grid: Record<string, number>; nodes: Node[] }
  stopWordsText: string
  setStopWordsText: (s: string) => void
  onSaveStopWords: () => void
  allNodes: Node[]
  addCodeGroup: (name: string, nodeIds: string[]) => void
  deleteCodeGroup: (id: string) => void
}) {
  const [codeGroupFormOpen, setCodeGroupFormOpen] = useState(false)
  const [newCodeGroupName, setNewCodeGroupName] = useState("")
  const [newCodeGroupNodeIds, setNewCodeGroupNodeIds] = useState<string[]>([])
  const addGroup = () => {
    addCodeGroup(newCodeGroupName, newCodeGroupNodeIds)
    setNewCodeGroupName("")
    setNewCodeGroupNodeIds([])
    setCodeGroupFormOpen(false)
  }
  const tabs: { id: QueryKind; label: string; icon: React.ReactNode }[] = [
    { id: "text", label: "Tìm văn bản", icon: <Search className="h-4 w-4" /> },
    { id: "wordfrequency", label: "Tần suất từ", icon: <Hash className="h-4 w-4" /> },
    { id: "coding", label: "Truy vấn mã", icon: <ListOrdered className="h-4 w-4" /> },
    { id: "matrix", label: "Ma trận mã", icon: <Table2 className="h-4 w-4" /> },
    { id: "crosstab", label: "Theo thuộc tính", icon: <Table2 className="h-4 w-4" /> },
    { id: "overlap", label: "Trùng mã", icon: <BarChart3 className="h-4 w-4" /> },
  ]
  return (
    <div className="p-4 flex flex-col h-full">
      <div className="flex gap-2 mb-4 flex-wrap items-center">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setQueryKind(t.id)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium ${queryKind === t.id ? "bg-emerald-600 text-white" : "bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-gray-300"}`}
          >
            {t.icon} {t.label}
          </button>
        ))}
        {(queryKind === "coding" || queryKind === "matrix" || queryKind === "crosstab" || queryKind === "overlap") && (
          <>
            <div className="flex items-center gap-2 ml-2">
              <label className="text-sm text-slate-500">Nhóm mã:</label>
              <select
                value={selectedCodeGroupId ?? ""}
                onChange={(e) => setSelectedCodeGroupId(e.target.value || null)}
                className="px-2 py-1 border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-sm"
              >
                <option value="">Tất cả mã</option>
                {codeGroups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCodeGroupFormOpen((o) => !o)}
                className="text-sm px-2 py-1 border border-slate-300 dark:border-gray-600 rounded"
              >
                {codeGroupFormOpen ? "Đóng" : "Thêm nhóm mã"}
              </button>
            </div>
          </>
        )}
      </div>
      {(queryKind === "coding" || queryKind === "matrix" || queryKind === "crosstab" || queryKind === "overlap") && codeGroupFormOpen && (
        <div className="mb-4 p-3 rounded-lg border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/50 space-y-2">
          <p className="text-sm font-medium">Tạo nhóm mã mới</p>
          <input
            type="text"
            value={newCodeGroupName}
            onChange={(e) => setNewCodeGroupName(e.target.value)}
            placeholder="Tên nhóm..."
            className="w-full max-w-xs px-2 py-1.5 text-sm border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
          />
          <div className="flex flex-wrap gap-2 max-h-32 overflow-auto">
            {allNodes.map((n) => (
              <label key={n.id} className="flex items-center gap-1 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={newCodeGroupNodeIds.includes(n.id)}
                  onChange={(e) =>
                    setNewCodeGroupNodeIds((prev) =>
                      e.target.checked ? [...prev, n.id] : prev.filter((id) => id !== n.id)
                    )
                  }
                />
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: n.color ?? "#94a3b8" }} />
                {n.name}
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={addGroup} className="px-3 py-1.5 bg-emerald-600 text-white rounded text-sm">
              Thêm nhóm
            </button>
            <button type="button" onClick={() => setCodeGroupFormOpen(false)} className="px-3 py-1.5 border rounded text-sm">
              Hủy
            </button>
          </div>
          {codeGroups.length > 0 && (
            <div className="pt-2 border-t border-slate-200 dark:border-gray-700">
              <p className="text-xs text-slate-500 mb-1">Nhóm đã tạo:</p>
              <ul className="flex flex-wrap gap-2">
                {codeGroups.map((g) => (
                  <li key={g.id} className="flex items-center gap-1 text-sm bg-white dark:bg-gray-800 px-2 py-1 rounded border">
                    {g.name}
                    <button type="button" onClick={() => deleteCodeGroup(g.id)} className="text-red-600 hover:underline">
                      <X className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {queryKind === "text" && (
        <div className="flex gap-2 mb-4">
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && runQuery()}
            placeholder="Tìm trong nội dung đã mã hóa..."
            className="flex-1 px-3 py-2 border border-slate-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
          />
          <button type="button" onClick={runQuery} className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-medium">
            Tìm
          </button>
        </div>
      )}

      {queryKind === "wordfrequency" && (
        <div className="mb-4 space-y-2">
          <div className="flex gap-2 flex-wrap items-center">
            <button type="button" onClick={runWordFrequency} className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-medium">
              Tính tần suất từ
            </button>
            <button type="button" onClick={onSaveStopWords} className="px-4 py-2 border border-slate-300 dark:border-gray-600 rounded-lg">
              Lưu từ loại trừ
            </button>
          </div>
          <label className="block text-sm font-medium text-slate-600 dark:text-gray-400">Từ loại trừ (stop words): mặc định + danh sách bên dưới (mỗi dòng một từ)</label>
          <textarea
            value={stopWordsText}
            onChange={(e) => setStopWordsText(e.target.value)}
            placeholder="Thêm từ cần loại trừ (vd: tên riêng, thuật ngữ)..."
            className="w-full h-20 px-3 py-2 border border-slate-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
          />
        </div>
      )}

      {queryKind === "coding" && (
        <div className="mb-4 space-y-2">
          <p className="text-sm text-slate-600 dark:text-gray-400">Chọn mã (nodes) để tìm nội dung được gán:</p>
          <div className="flex flex-wrap gap-2">
            {nodes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() =>
                  setCodingQueryNodeIds((prev) =>
                    prev.includes(n.id) ? prev.filter((id) => id !== n.id) : [...prev, n.id]
                  )
                }
                className={`px-3 py-1.5 rounded-full text-sm flex items-center gap-1.5 ${codingQueryNodeIds.includes(n.id) ? "ring-2 ring-emerald-600 bg-emerald-100 dark:bg-emerald-900/40" : "bg-slate-200 dark:bg-gray-700"}`}
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: n.color ?? "#94a3b8" }} />
                {n.name}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                checked={codingQueryAnd}
                onChange={() => setCodingQueryAnd(true)}
              />
              Và (cùng nguồn có tất cả mã đã chọn)
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                checked={!codingQueryAnd}
                onChange={() => setCodingQueryAnd(false)}
              />
              Hoặc (có ít nhất một mã)
            </label>
          </div>
          <button type="button" onClick={runCodingQuery} className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-medium">
            Chạy truy vấn
          </button>
        </div>
      )}

      {queryKind === "matrix" && (
        <div className="flex-1 overflow-auto">
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-gray-700">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800">
                  <th className="text-left p-2 font-medium sticky left-0 bg-slate-50 dark:bg-gray-800 min-w-[120px]">Nguồn \ Mã</th>
                  {matrixData.nodes.map((n) => (
                    <th key={n.id} className="text-left p-2 font-medium min-w-[80px]">
                      <span className="w-2 h-2 rounded-full inline-block mr-1" style={{ backgroundColor: n.color ?? "#94a3b8" }} />
                      {n.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixData.sources.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100 dark:border-gray-800">
                    <td className="p-2 font-medium sticky left-0 bg-white dark:bg-gray-900">{s.name}</td>
                    {matrixData.cols.map((nodeId) => {
                      const key = `${s.id}\t${nodeId}`
                      const count = matrixData.grid[key] ?? 0
                      return (
                        <td key={nodeId} className="p-2 text-center">{count}</td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {queryKind === "crosstab" && (
        <div className="flex-1 overflow-auto space-y-2">
          <label className="flex items-center gap-2 text-sm">
            <span>Thuộc tính (metadata):</span>
            <select
              value={crosstabAttrKey}
              onChange={(e) => setCrosstabAttrKey(e.target.value)}
              className="px-2 py-1.5 border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
            >
              {metadataKeysForCrosstab.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          </label>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-gray-700">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800">
                  <th className="text-left p-2 font-medium sticky left-0 bg-slate-50 dark:bg-gray-800 min-w-[120px]">Thuộc tính \ Mã</th>
                  {crosstabData.nodes.map((n) => (
                    <th key={n.id} className="text-left p-2 font-medium min-w-[80px]">
                      <span className="w-2 h-2 rounded-full inline-block mr-1" style={{ backgroundColor: n.color ?? "#94a3b8" }} />
                      {n.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {crosstabData.rows.length === 0 ? (
                  <tr>
                    <td colSpan={(crosstabData.cols.length + 1)} className="p-4 text-slate-500 text-center">
                      Điền metadata (vd. Người tham gia) cho nguồn để so sánh theo thuộc tính.
                    </td>
                  </tr>
                ) : (
                  crosstabData.rows.map((attrVal) => (
                    <tr key={attrVal} className="border-b border-slate-100 dark:border-gray-800">
                      <td className="p-2 font-medium sticky left-0 bg-white dark:bg-gray-900">{attrVal}</td>
                      {crosstabData.cols.map((nodeId) => {
                        const key = `${attrVal}\t${nodeId}`
                        const count = crosstabData.grid[key] ?? 0
                        return <td key={nodeId} className="p-2 text-center">{count}</td>
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {queryKind === "overlap" && (
        <div className="flex-1 overflow-auto space-y-2">
          <p className="text-sm text-slate-600 dark:text-gray-400">
            Số đoạn văn bản cùng được gán hai mã (trùng mã). Giao nhau giữa các mã.
          </p>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-gray-700">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800">
                  <th className="text-left p-2 font-medium sticky left-0 bg-slate-50 dark:bg-gray-800 min-w-[120px]">Mã \ Mã</th>
                  {overlapData.nodes.map((n) => (
                    <th key={n.id} className="text-left p-2 font-medium min-w-[80px]">
                      <span className="w-2 h-2 rounded-full inline-block mr-1" style={{ backgroundColor: n.color ?? "#94a3b8" }} />
                      {n.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {overlapData.nodes.map((n1) => (
                  <tr key={n1.id} className="border-b border-slate-100 dark:border-gray-800">
                    <td className="p-2 font-medium sticky left-0 bg-white dark:bg-gray-900 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: n1.color ?? "#94a3b8" }} />
                      {n1.name}
                    </td>
                    {overlapData.nodes.map((n2) => {
                      const key = `${n1.id}\t${n2.id}`
                      const count = overlapData.grid[key] ?? 0
                      return (
                        <td key={n2.id} className="p-2 text-center">
                          {count}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(queryKind === "text" || queryKind === "coding") && (
        <div className="flex-1 overflow-auto rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900">
          {queryResults.length === 0 ? (
            <p className="p-4 text-slate-500 dark:text-gray-400 text-sm">
              {queryKind === "text" && !queryText.trim() && "Nhập từ khóa và bấm Tìm."}
              {queryKind === "coding" && codingQueryNodeIds.length === 0 && "Chọn ít nhất một mã rồi bấm Chạy truy vấn."}
              {((queryKind === "text" && queryText.trim()) || (queryKind === "coding" && codingQueryNodeIds.length > 0)) && "Không có kết quả."}
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-gray-700">
              {queryResults.map((c) => {
                const node = nodes.find((n) => n.id === c.nodeId)
                const source = sources.find((s) => s.id === c.sourceId)
                return (
                  <li key={c.id} className="p-4 hover:bg-slate-50 dark:hover:bg-gray-800/50">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="inline-block w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: node?.color ?? "#94a3b8" }} />
                      <span className="text-sm font-medium text-slate-700 dark:text-gray-300">{node?.name ?? "—"}</span>
                      <span className="text-xs text-slate-500">• {source?.name ?? "—"}</span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-gray-400">"{c.excerpt}"</p>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      {queryKind === "wordfrequency" && (
        <div className="flex-1 overflow-auto">
          {wordFreqResults.length === 0 ? (
            <p className="p-4 text-slate-500 dark:text-gray-400 text-sm">Bấm &quot;Tính tần suất từ&quot; để phân tích.</p>
          ) : (
            <div className="rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800">
                    <th className="text-left p-2 font-medium">Từ</th>
                    <th className="text-right p-2 font-medium">Số lần</th>
                  </tr>
                </thead>
                <tbody>
                  {wordFreqResults.map((w, i) => (
                    <tr key={i} className="border-b border-slate-100 dark:border-gray-800">
                      <td className="p-2">{w.word}</td>
                      <td className="p-2 text-right">{w.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

type VizTabId = "bar" | "pie" | "treemap" | "radial" | "codecloud" | "heatmap" | "crosstab" | "network" | "wordcloud" | "coder"
type VizSortId = "name-asc" | "name-desc" | "count-desc" | "count-asc"

function VisualizationPanel({
  nodeCountForChart,
  wordFreqResults,
  runWordFrequency,
  matrixData,
  crosstabData,
  crosstabAttrKey,
  overlapData,
  nodes,
  sources,
  codes,
}: {
  nodeCountForChart: { name: string; count: number; fill: string }[]
  wordFreqResults: WordCount[]
  runWordFrequency: () => void
  matrixData: { rows: string[]; cols: string[]; grid: Record<string, number>; sources: Source[]; nodes: Node[] }
  crosstabData: { rows: string[]; cols: string[]; grid: Record<string, number>; nodes: Node[] }
  crosstabAttrKey: string
  overlapData: { nodeIds: string[]; grid: Record<string, number>; nodes: Node[] }
  nodes: Node[]
  sources: Source[]
  codes: CodeRef[]
}) {
  const [vizTab, setVizTab] = useState<VizTabId>("bar")
  const [vizSort, setVizSort] = useState<VizSortId>("count-desc")
  const hasWordFreq = wordFreqResults.length > 0
  const hasCodes = nodeCountForChart.some((d) => d.count > 0)
  const chartHeight = 320

  const vizTabs: { id: VizTabId; label: string; icon: React.ReactNode }[] = [
    { id: "bar", label: "Biểu đồ cột", icon: <BarChart3 className="h-4 w-4" /> },
    { id: "pie", label: "Biểu đồ tròn", icon: <Table2 className="h-4 w-4" /> },
    { id: "treemap", label: "Treemap mã", icon: <FolderTree className="h-4 w-4" /> },
    { id: "radial", label: "Biểu đồ vòng", icon: <BarChart3 className="h-4 w-4" /> },
    { id: "codecloud", label: "Đám mây mã", icon: <Cloud className="h-4 w-4" /> },
    { id: "heatmap", label: "Heat map (nguồn × mã)", icon: <Table2 className="h-4 w-4" /> },
    { id: "crosstab", label: "So sánh theo thuộc tính", icon: <BarChart3 className="h-4 w-4" /> },
    { id: "network", label: "Liên kết mã", icon: <Hash className="h-4 w-4" /> },
    { id: "wordcloud", label: "Word cloud", icon: <Cloud className="h-4 w-4" /> },
    { id: "coder", label: "Theo người mã hóa", icon: <ListOrdered className="h-4 w-4" /> },
  ]

  const sortedChartData = useMemo(() => {
    const arr = [...nodeCountForChart]
    if (vizSort === "name-asc") return arr.sort((a, b) => a.name.localeCompare(b.name))
    if (vizSort === "name-desc") return arr.sort((a, b) => b.name.localeCompare(a.name))
    if (vizSort === "count-desc") return arr.sort((a, b) => b.count - a.count)
    if (vizSort === "count-asc") return arr.sort((a, b) => a.count - b.count)
    return arr
  }, [nodeCountForChart, vizSort])

  /** Dữ liệu cho biểu đồ so sánh theo thuộc tính: mỗi mã có một cột cho mỗi giá trị metadata */
  const crosstabChartData = useMemo(() => {
    if (crosstabData.rows.length === 0 || crosstabData.nodes.length === 0) return []
    return crosstabData.nodes.map((n) => {
      const row: Record<string, string | number> = { name: n.name }
      crosstabData.rows.forEach((attrVal) => {
        const key = `${attrVal}\t${n.id}`
        row[attrVal] = crosstabData.grid[key] ?? 0
      })
      return row
    })
  }, [crosstabData])

  const crosstabBarKeys = crosstabData.rows
  const chartContainerRef = useRef<HTMLDivElement>(null)

  const exportChartAsSvg = useCallback(() => {
    const container = chartContainerRef.current
    if (!container) return
    const svg = container.querySelector("svg")
    if (!svg) return
    const clone = svg.cloneNode(true) as SVGElement
    const box = svg.getBoundingClientRect()
    clone.setAttribute("width", String(box.width))
    clone.setAttribute("height", String(box.height))
    const s = new XMLSerializer()
    const str = '<?xml version="1.0" encoding="UTF-8"?>\n' + s.serializeToString(clone)
    const blob = new Blob([str], { type: "image/svg+xml;charset=utf-8" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `annota-chart-${vizTab}-${Date.now()}.svg`
    a.click()
    URL.revokeObjectURL(a.href)
  }, [vizTab])

  return (
    <div className="p-4 flex flex-col h-full overflow-auto" ref={chartContainerRef}>
      <div className="flex flex-wrap gap-2 mb-4 items-center">
        {vizTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setVizTab(t.id)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium ${vizTab === t.id ? "bg-emerald-600 text-white" : "bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-gray-300"}`}
          >
            {t.icon} {t.label}
          </button>
        ))}
        {(vizTab === "bar" || vizTab === "pie" || vizTab === "radial" || vizTab === "treemap" || vizTab === "crosstab" || vizTab === "network") && (
          <button
            type="button"
            onClick={exportChartAsSvg}
            className="ml-2 px-3 py-2 rounded-lg text-sm font-medium bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-gray-300 flex items-center gap-1.5"
            aria-label="Xuất biểu đồ dạng SVG"
          >
            <Download className="h-4 w-4" /> Xuất SVG
          </button>
        )}
        {(vizTab === "bar" || vizTab === "pie" || vizTab === "treemap" || vizTab === "radial" || vizTab === "codecloud") && (
          <select
            value={vizSort}
            onChange={(e) => setVizSort(e.target.value as VizSortId)}
            className="ml-2 px-2 py-1.5 rounded-lg text-sm border border-slate-300 dark:border-gray-600 bg-white dark:bg-gray-800"
            aria-label="Sắp xếp mã"
          >
            <option value="count-desc">Số lần mã hóa giảm dần</option>
            <option value="count-asc">Số lần mã hóa tăng dần</option>
            <option value="name-asc">Tên A → Z</option>
            <option value="name-desc">Tên Z → A</option>
          </select>
        )}
      </div>

      {(vizTab === "bar" || vizTab === "pie" || vizTab === "radial" || vizTab === "treemap" || vizTab === "codecloud") && !hasCodes && (
        <p className="text-slate-500 dark:text-gray-400 text-sm mb-4">Chưa có mã hóa. Gán mã trong nguồn để xem trực quan.</p>
      )}

      {vizTab === "bar" && (
        <section className="mb-6">
          <h3 className="text-base font-semibold mb-2">Số lần mã hóa theo mã</h3>
          <div className="rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4" style={{ height: chartHeight }}>
            {hasCodes ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sortedChartData} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {sortedChartData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : null}
          </div>
        </section>
      )}

      {vizTab === "pie" && (
        <section className="mb-6">
          <h3 className="text-base font-semibold mb-2">Phân bố mã hóa (biểu đồ tròn)</h3>
          <div className="rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4" style={{ height: chartHeight }}>
            {hasCodes ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sortedChartData.filter((d) => d.count > 0)}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius="80%"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {sortedChartData.filter((d) => d.count > 0).map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => [v, "Số lần"]} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : null}
          </div>
        </section>
      )}

      {vizTab === "treemap" && (
        <section className="mb-6">
          <h3 className="text-base font-semibold mb-2">Treemap mã (diện tích theo số lần mã hóa)</h3>
          <div className="rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4" style={{ height: chartHeight }}>
            {hasCodes ? (
              <ResponsiveContainer width="100%" height="100%">
                <Treemap
                  data={sortedChartData.filter((d) => d.count > 0).map((d) => ({ name: d.name, value: d.count, fill: d.fill }))}
                  dataKey="value"
                  stroke="#fff"
                  content={({ x, y, width, height, name, fill }) => (
                    <g>
                      <rect x={x} y={y} width={width} height={height} fill={fill ?? "#94a3b8"} stroke="#fff" strokeWidth={2} />
                      <text x={x + width / 2} y={y + height / 2} textAnchor="middle" dominantBaseline="middle" fill="#fff" fontSize={12} fontWeight="bold">
                        {name}
                      </text>
                    </g>
                  )}
                />
              </ResponsiveContainer>
            ) : null}
          </div>
        </section>
      )}

      {vizTab === "radial" && (
        <section className="mb-6">
          <h3 className="text-base font-semibold mb-2">Biểu đồ vòng (radial)</h3>
          <div className="rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4" style={{ height: chartHeight }}>
            {hasCodes ? (
              <ResponsiveContainer width="100%" height="100%">
                <RadialBarChart
                  innerRadius="10%"
                  outerRadius="90%"
                  data={sortedChartData.filter((d) => d.count > 0).map((d) => ({ ...d, fill: d.fill }))}
                  startAngle={180}
                  endAngle={0}
                >
                  <RadialBar dataKey="count" nameKey="name" cornerRadius={4} />
                  <Legend />
                  <Tooltip formatter={(v: number) => [v, "Số lần"]} />
                </RadialBarChart>
              </ResponsiveContainer>
            ) : null}
          </div>
        </section>
      )}

      {vizTab === "codecloud" && (
        <section className="mb-6">
          <h3 className="text-base font-semibold mb-2">Đám mây mã (kích thước theo tần suất)</h3>
          <div className="rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 flex flex-wrap gap-3 justify-center items-center min-h-[280px]">
            {hasCodes
              ? sortedChartData
                  .filter((d) => d.count > 0)
                  .map((n, i) => {
                    const max = Math.max(...sortedChartData.map((x) => x.count), 1)
                    const scale = 0.85 + (n.count / max) * 1.5
                    return (
                      <span
                        key={i}
                        className="font-medium text-slate-700 dark:text-gray-200 hover:opacity-90"
                        style={{ fontSize: `${Math.round(14 * scale)}px`, color: n.fill }}
                      >
                        {n.name}
                      </span>
                    )
                  })
              : null}
          </div>
        </section>
      )}

      {vizTab === "heatmap" && (
        <section className="mb-6">
          <h3 className="text-base font-semibold mb-2">Heat map: Nguồn × Mã (cường độ mã hóa)</h3>
          <div className="rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 overflow-auto">
            {matrixData.sources.length === 0 || matrixData.nodes.length === 0 ? (
              <p className="text-slate-500 dark:text-gray-400 text-sm">Chưa có nguồn hoặc mã.</p>
            ) : (
              <div className="inline-block min-w-full">
                <div className="grid gap-px bg-slate-200 dark:bg-gray-600" style={{ gridTemplateColumns: `120px repeat(${matrixData.nodes.length}, minmax(48px, 1fr))` }}>
                  <div className="bg-slate-100 dark:bg-gray-800 p-2 text-xs font-medium sticky left-0 z-10" />
                  {matrixData.nodes.map((n) => (
                    <div key={n.id} className="bg-slate-100 dark:bg-gray-800 p-2 text-xs font-medium truncate" title={n.name}>
                      <span className="w-2 h-2 rounded-full inline-block mr-1 shrink-0" style={{ backgroundColor: n.color ?? "#94a3b8" }} />
                      {n.name}
                    </div>
                  ))}
                  {matrixData.sources.map((s) => (
                    <React.Fragment key={s.id}>
                      <div className="bg-white dark:bg-gray-900 p-2 text-xs font-medium sticky left-0">
                        {s.name}
                      </div>
                      {matrixData.nodes.map((n) => {
                        const key = `${s.id}\t${n.id}`
                        const count = matrixData.grid[key] ?? 0
                        const maxVal = Math.max(...Object.values(matrixData.grid), 1)
                        const intensity = maxVal > 0 ? count / maxVal : 0
                        const bg = intensity === 0 ? "bg-slate-50 dark:bg-gray-800" : intensity < 0.33 ? "bg-emerald-100 dark:bg-emerald-900/30" : intensity < 0.66 ? "bg-emerald-200 dark:bg-emerald-800/50" : "bg-emerald-400 dark:bg-emerald-600"
                        return (
                          <div key={n.id} className={`p-2 text-center text-xs ${bg}`} title={`${s.name} × ${n.name}: ${count}`}>
                            {count || "—"}
                          </div>
                        )
                      })}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {vizTab === "crosstab" && (
        <section className="mb-6">
          <h3 className="text-base font-semibold mb-2">So sánh theo thuộc tính ({crosstabAttrKey})</h3>
          <div className="rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4" style={{ height: chartHeight }}>
            {crosstabChartData.length === 0 || crosstabBarKeys.length === 0 ? (
              <p className="text-slate-500 dark:text-gray-400 text-sm">Điền metadata (vd. Người tham gia) cho nguồn để so sánh.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={crosstabChartData} margin={{ top: 8, right: 8, left: 8, bottom: 8 }} layout="vertical">
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  {crosstabBarKeys.map((key, i) => {
                    const colors = ["#3b82f6", "#22c55e", "#eab308", "#ef4444", "#a855f7", "#ec4899", "#06b6d4", "#f97316"]
                    return <Bar key={key} dataKey={key} stackId="a" fill={colors[i % colors.length]} radius={[0, 0, 0, 0]} />
                  })}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      )}

      {vizTab === "network" && (
        <section className="mb-6">
          <h3 className="text-base font-semibold mb-2">Liên kết mã (đồng xuất hiện trong cùng đoạn)</h3>
          <div className="rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 overflow-auto" style={{ minHeight: chartHeight }}>
            {overlapData.nodes.length === 0 ? (
              <p className="text-slate-500 dark:text-gray-400 text-sm">Chưa đủ mã hoặc không có đoạn trùng mã.</p>
            ) : (
              <NetworkGraph overlapData={overlapData} />
            )}
          </div>
        </section>
      )}

      {vizTab === "wordcloud" && (
        <section>
          <h3 className="text-base font-semibold mb-2">Word cloud (tần suất từ)</h3>
          {!hasWordFreq && (
            <button type="button" onClick={runWordFrequency} className="mb-4 px-4 py-2 bg-emerald-600 text-white rounded-lg font-medium">
              Tính tần suất từ để hiển thị
            </button>
          )}
          {hasWordFreq && (
            <div className="flex flex-wrap gap-2 p-4 rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900">
              {wordFreqResults.slice(0, 50).map((w, i) => {
                const max = wordFreqResults[0]?.count ?? 1
                const scale = 0.7 + (w.count / max) * 1.3
                return (
                  <span
                    key={i}
                    className="text-slate-700 dark:text-gray-300 hover:underline"
                    style={{ fontSize: `${Math.round(12 * scale)}px` }}
                  >
                    {w.word}
                  </span>
                )
              })}
            </div>
          )}
        </section>
      )}

      {vizTab === "coder" && (
        <section className="mb-6">
          <h3 className="text-base font-semibold mb-2">Theo người mã hóa (Inter-coder)</h3>
          <p className="text-sm text-slate-500 dark:text-gray-400 mb-2">
            Số lần mã hóa theo từng mã và theo người mã hóa (coder). Gán <code className="px-1 bg-slate-100 dark:bg-gray-800 rounded">coder_id</code> khi mã hóa để sử dụng.
          </p>
          {(() => {
            const coderIds = [...new Set(codes.map((c) => c.coderId).filter(Boolean))] as string[]
            if (coderIds.length === 0) {
              return (
                <p className="text-slate-500 dark:text-gray-400 text-sm rounded-lg border border-slate-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-900">
                  Chưa có mã hóa nào gắn người mã (coder_id). Có thể bổ sung trường coder khi lưu mã hóa để so sánh nhiều người mã.
                </p>
              )
            }
            const grid: Record<string, number> = {}
            codes.forEach((c) => {
              const key = `${c.nodeId}\t${c.coderId ?? "(không rõ)"}`
              grid[key] = (grid[key] ?? 0) + 1
            })
            return (
              <div className="rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-gray-800">
                      <th className="text-left p-2">Mã</th>
                      {coderIds.map((cid) => (
                        <th key={cid} className="p-2 text-center">{cid || "(không rõ)"}</th>
                      ))}
                      <th className="p-2 text-center">Tổng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {nodes.map((n) => {
                      const rowTotal = coderIds.reduce((sum, cid) => sum + (grid[`${n.id}\t${cid}`] ?? 0), 0)
                      if (rowTotal === 0) return null
                      return (
                        <tr key={n.id} className="border-t border-slate-200 dark:border-gray-700">
                          <td className="p-2 font-medium">{n.name}</td>
                          {coderIds.map((cid) => (
                            <td key={cid} className="p-2 text-center">{grid[`${n.id}\t${cid}`] ?? 0}</td>
                          ))}
                          <td className="p-2 text-center font-medium">{rowTotal}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )
          })()}
        </section>
      )}
    </div>
  )
}

/** Sơ đồ nút–cạnh: mã là nút, cạnh = đồng xuất hiện, độ dày = số lần */
function NetworkGraph({ overlapData }: { overlapData: { nodeIds: string[]; grid: Record<string, number>; nodes: Node[] } }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [dimensions, setDimensions] = useState({ w: 400, h: 300 })
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      setDimensions({ w: el.clientWidth, h: Math.max(280, el.clientHeight) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const { nodes: nodeList, grid } = overlapData
  const links: { n1: Node; n2: Node; count: number }[] = []
  nodeList.forEach((n1) => {
    nodeList.forEach((n2) => {
      if (n1.id >= n2.id) return
      const key = `${n1.id}\t${n2.id}`
      const count = grid[key] ?? 0
      if (count > 0) links.push({ n1, n2, count })
    })
  })

  const maxCount = Math.max(...links.map((l) => l.count), 1)
  const centerX = dimensions.w / 2
  const centerY = dimensions.h / 2
  const radius = Math.min(dimensions.w, dimensions.h) * 0.35
  const nodePos: Record<string, { x: number; y: number }> = {}
  nodeList.forEach((n, i) => {
    const angle = (i / nodeList.length) * 2 * Math.PI - Math.PI / 2
    nodePos[n.id] = { x: centerX + radius * Math.cos(angle), y: centerY + radius * Math.sin(angle) }
  })

  return (
    <div ref={containerRef} className="w-full" style={{ minHeight: dimensions.h }}>
      <svg width={dimensions.w} height={dimensions.h} className="overflow-visible">
        {links.map((l, i) => {
          const p1 = nodePos[l.n1.id]
          const p2 = nodePos[l.n2.id]
          if (!p1 || !p2) return null
          const strokeW = 1 + (l.count / maxCount) * 4
          return (
            <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#94a3b8" strokeWidth={strokeW} strokeOpacity={0.6} />
          )
        })}
        {nodeList.map((n) => {
          const pos = nodePos[n.id]
          if (!pos) return null
          return (
            <g key={n.id}>
              <circle cx={pos.x} cy={pos.y} r={14} fill={n.color ?? "#94a3b8"} stroke="#fff" strokeWidth={2} />
              <text x={pos.x} y={pos.y} textAnchor="middle" dominantBaseline="middle" fontSize={10} fill="#fff" fontWeight="bold">
                {n.name.slice(0, 6)}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

const MEMO_TYPE_LABELS: Record<NonNullable<Memo["memoType"]>, string> = {
  memo: "Memo",
  commentary: "Commentary",
  theory: "Theory",
}

function MemoDetailView({
  memo,
  onUpdate,
  onClose,
}: {
  memo: Memo
  onUpdate: (id: string, patch: Partial<Pick<Memo, "title" | "content" | "memoType">>) => void
  onClose: () => void
}) {
  const [title, setTitle] = useState(memo.title)
  const [content, setContent] = useState(memo.content)
  const [memoType, setMemoType] = useState<NonNullable<Memo["memoType"]>>(memo.memoType ?? "memo")
  useEffect(() => {
    setTitle(memo.title)
    setContent(memo.content)
    setMemoType(memo.memoType ?? "memo")
  }, [memo.id, memo.title, memo.content, memo.memoType])
  const save = () => {
    onUpdate(memo.id, { title, content, memoType })
  }
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-gray-800">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={save}
          className="flex-1 bg-transparent text-lg font-semibold border-none focus:ring-0"
        />
        <select
          value={memoType}
          onChange={(e) => { setMemoType(e.target.value as NonNullable<Memo["memoType"]>); onUpdate(memo.id, { memoType: e.target.value as NonNullable<Memo["memoType"]> }) }}
          className="text-sm px-2 py-1 border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
        >
          {(Object.entries(MEMO_TYPE_LABELS) as [NonNullable<Memo["memoType"]>, string][]).map(([val, label]) => (
            <option key={val} value={val}>{label}</option>
          ))}
        </select>
        <button type="button" onClick={onClose} className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-gray-800 rounded">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex-1 overflow-auto p-4">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onBlur={save}
          placeholder="Nội dung memo..."
          className="w-full h-full min-h-[200px] p-3 border border-slate-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
        />
      </div>
    </div>
  )
}

function NodeTreeItem({
  node,
  nodesByParent,
  nodes,
  selectedNodeId,
  onSelect,
  onDelete,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  editingNodeId,
  editingNodeName,
  onEditingNodeNameChange,
  visibleNodeIds,
  depth = 0,
}: {
  node: Node
  nodesByParent: Map<string | null, Node[]>
  nodes: Node[]
  selectedNodeId: string | null
  onSelect: (id: string) => void
  onDelete: (id: string) => void
  onStartEdit: (id: string, name: string) => void
  onSaveEdit: (id: string) => void
  onCancelEdit: () => void
  editingNodeId: string | null
  editingNodeName: string
  onEditingNodeNameChange: (v: string) => void
  visibleNodeIds: Set<string> | null
  depth?: number
}) {
  const [open, setOpen] = useState(true)
  const n = node
  const isEditing = editingNodeId === n.id
  const isSelected = selectedNodeId === n.id
  const rawChildren = nodesByParent.get(n.id) ?? []
  const children = visibleNodeIds ? rawChildren.filter((c) => visibleNodeIds.has(c.id)) : rawChildren
  const hasChildren = children.length > 0

  return (
    <li className="group">
      <div className="flex items-center gap-0.5">
        {hasChildren ? (
          <button type="button" onClick={() => setOpen((o) => !o)} className="p-0.5">
            {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <span className="w-4" />
        )}
        {isEditing ? (
          <>
            <input
              type="text"
              value={editingNodeName}
              onChange={(e) => onEditingNodeNameChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSaveEdit(n.id)
                if (e.key === "Escape") onCancelEdit()
              }}
              className="flex-1 px-1 py-0.5 text-sm border rounded bg-white dark:bg-gray-800"
              autoFocus
            />
            <button type="button" onClick={() => onSaveEdit(n.id)} className="p-1 text-emerald-600">
              <Check className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={onCancelEdit} className="p-1 text-slate-500">
              <X className="h-3.5 w-3.5" />
            </button>
          </>
        ) : (
          <>
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: n.color ?? "#94a3b8" }}
            />
            <button
              type="button"
              onClick={() => onSelect(n.id)}
              className={`flex-1 text-left px-1.5 py-1 rounded text-sm truncate ${isSelected ? "bg-emerald-100 dark:bg-emerald-900/40" : "hover:bg-slate-100 dark:hover:bg-gray-800"}`}
            >
              {n.name}
            </button>
            <button
              type="button"
              onClick={() => onStartEdit(n.id, n.name)}
              className="p-1 opacity-0 group-hover:opacity-100 text-slate-500 rounded"
            >
              <Edit2 className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(n.id)}
              className="p-1 opacity-0 group-hover:opacity-100 text-red-600 rounded"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </>
        )}
      </div>
      {open && hasChildren && (
        <ul className="space-y-0.5" style={{ paddingLeft: 12 }}>
          {children.map((child) => (
            <NodeTreeItem
              key={child.id}
              node={child}
              nodesByParent={nodesByParent}
              nodes={nodes}
              selectedNodeId={selectedNodeId}
              onSelect={onSelect}
              onDelete={onDelete}
              onStartEdit={onStartEdit}
              onSaveEdit={onSaveEdit}
              onCancelEdit={onCancelEdit}
              editingNodeId={editingNodeId}
              editingNodeName={editingNodeName}
              onEditingNodeNameChange={onEditingNodeNameChange}
              visibleNodeIds={visibleNodeIds}
              depth={depth + 1}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

function NodeTreeList({
  parentId,
  nodesByParent,
  nodes,
  selectedNodeId,
  onSelect,
  onDelete,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  editingNodeId,
  editingNodeName,
  onEditingNodeNameChange,
  visibleNodeIds = null,
}: {
  parentId: string | null
  nodesByParent: Map<string | null, Node[]>
  nodes: Node[]
  selectedNodeId: string | null
  onSelect: (id: string) => void
  onDelete: (id: string) => void
  onStartEdit: (id: string, name: string) => void
  onSaveEdit: (id: string) => void
  onCancelEdit: () => void
  editingNodeId: string | null
  editingNodeName: string
  onEditingNodeNameChange: (v: string) => void
  visibleNodeIds?: Set<string> | null
}) {
  const rawChildren = nodesByParent.get(parentId) ?? []
  const children = visibleNodeIds ? rawChildren.filter((n) => visibleNodeIds.has(n.id)) : rawChildren
  if (children.length === 0) return null
  return (
    <ul className="space-y-0.5">
      {children.map((n) => (
        <NodeTreeItem
          key={n.id}
          node={n}
          nodesByParent={nodesByParent}
          nodes={nodes}
          selectedNodeId={selectedNodeId}
          onSelect={onSelect}
          onDelete={onDelete}
          onStartEdit={onStartEdit}
          onSaveEdit={onSaveEdit}
          onCancelEdit={onCancelEdit}
          editingNodeId={editingNodeId}
          editingNodeName={editingNodeName}
          onEditingNodeNameChange={onEditingNodeNameChange}
          visibleNodeIds={visibleNodeIds ?? null}
        />
      ))}
    </ul>
  )
}

function DocumentView({
  source,
  codes,
  annotations,
  nodes,
  folders,
  onUpdateContent,
  onUpdateSource,
  onTextSelect,
  onRemoveCode,
  onRemoveAnnotation,
  onOpenAutoCode,
  onCreateSummaryMemo,
  fileDownloadUrl,
  showCodingStripes,
  onToggleCodingStripes,
}: {
  source: Source
  codes: CodeRef[]
  annotations: Annotation[]
  nodes: Node[]
  folders: FolderType[]
  onUpdateContent: (content: string) => void
  onUpdateSource: (patch: Partial<Source>) => void
  onTextSelect: (text: string) => void
  onRemoveCode: (codeId: string) => void
  onRemoveAnnotation: (id: string) => void
  onOpenAutoCode: () => void
  onCreateSummaryMemo?: () => void
  fileDownloadUrl?: string
  showCodingStripes?: boolean
  onToggleCodingStripes?: () => void
}) {
  const [content, setContent] = useState(source.content)
  const [editing, setEditing] = useState(false)
  const [metaOpen, setMetaOpen] = useState(false)
  const [annotationsOpen, setAnnotationsOpen] = useState(false)
  const metadata = source.metadata || {}

  const syncContent = (value: string) => {
    setContent(value)
    onUpdateContent(value)
  }

  const setMeta = (key: string, value: string) => {
    onUpdateSource({ metadata: { ...metadata, [key]: value } })
  }

  const handleMouseUp = () => {
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed) return
    const text = sel.toString().trim()
    if (!text) return
    if (source.content.indexOf(text) === -1) return
    onTextSelect(text)
  }

  const sortedCodes = useMemo(
    () => [...codes].sort((a, b) => a.start - b.start),
    [codes]
  )

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-2 border-b border-slate-200 dark:border-gray-800 flex items-center justify-between flex-wrap gap-2">
        <h2 className="font-semibold text-slate-800 dark:text-gray-100 truncate">{source.name}</h2>
        <div className="flex items-center gap-2 flex-wrap">
          {fileDownloadUrl && (
            <a
              href={fileDownloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm px-2 py-1 rounded bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-gray-300 hover:underline flex items-center gap-1"
            >
              <Download className="h-3.5 w-3.5" /> Tải file gốc
            </a>
          )}
          {onCreateSummaryMemo && (
            <button
              type="button"
              onClick={onCreateSummaryMemo}
              className="text-sm px-2 py-1 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200"
            >
              Tạo memo tóm tắt từ nguồn
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAutoCode}
            className="text-sm px-2 py-1 rounded bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-gray-300"
          >
            Mã hóa theo từ khóa
          </button>
          {onToggleCodingStripes && (
            <button
              type="button"
              onClick={onToggleCodingStripes}
              className={`text-sm px-2 py-1 rounded ${showCodingStripes ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200" : "bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-gray-300"}`}
            >
              Thanh mã (stripes)
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            className="text-sm text-emerald-600 dark:text-emerald-400"
          >
            {editing ? "Xem" : "Sửa"}
          </button>
        </div>
      </div>
      <div className="px-4 py-2 border-b border-slate-200 dark:border-gray-800 bg-slate-50 dark:bg-gray-800/50">
        <button
          type="button"
          onClick={() => setMetaOpen((o) => !o)}
          className="text-sm font-medium text-slate-600 dark:text-gray-400 flex items-center gap-1"
        >
          {metaOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          Metadata (người tham gia, thời gian, địa điểm…)
        </button>
        {metaOpen && (
          <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
            <label className="flex flex-col gap-0.5 sm:col-span-3">
              <span className="text-slate-500">Thư mục</span>
              <select
                value={source.folderId ?? ""}
                onChange={(e) => onUpdateSource({ folderId: e.target.value || null })}
                className="px-2 py-1 border rounded bg-white dark:bg-gray-800 max-w-xs"
              >
                <option value="">-- Không --</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="text-slate-500">Người tham gia</span>
              <input
                type="text"
                value={metadata.participant ?? ""}
                onChange={(e) => setMeta("participant", e.target.value)}
                className="px-2 py-1 border rounded bg-white dark:bg-gray-800"
              />
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="text-slate-500">Thời gian</span>
              <input
                type="text"
                value={metadata.date ?? ""}
                onChange={(e) => setMeta("date", e.target.value)}
                placeholder="VD: 2024-01-15"
                className="px-2 py-1 border rounded bg-white dark:bg-gray-800"
              />
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="text-slate-500">Địa điểm</span>
              <input
                type="text"
                value={metadata.location ?? ""}
                onChange={(e) => setMeta("location", e.target.value)}
                className="px-2 py-1 border rounded bg-white dark:bg-gray-800"
              />
            </label>
            {Object.entries(metadata)
              .filter(([k]) => !["participant", "date", "location"].includes(k))
              .map(([k, v]) => (
                <div key={k} className="sm:col-span-3 flex gap-2 items-center">
                  <input
                    type="text"
                    value={k}
                    readOnly
                    className="w-24 px-2 py-1 border rounded bg-slate-100 dark:bg-gray-700 text-xs"
                  />
                  <input
                    type="text"
                    value={v}
                    onChange={(e) => setMeta(k, e.target.value)}
                    className="flex-1 px-2 py-1 border rounded bg-white dark:bg-gray-800"
                  />
                </div>
              ))}
          </div>
        )}
      </div>
      <div className="flex-1 overflow-auto p-4">
        {editing ? (
          <textarea
            value={content}
            onChange={(e) => syncContent(e.target.value)}
            placeholder="Nhập hoặc dán nội dung nguồn..."
            className="w-full h-full min-h-[200px] p-3 border border-slate-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 font-mono text-sm"
          />
        ) : (
          <>
            <div className="flex flex-1 min-h-0 gap-2">
              {showCodingStripes && codes.length > 0 && (
                <CodingStripes contentLength={content.length} codes={sortedCodes} nodes={nodes} />
              )}
              <div
                className="flex-1 min-w-0 prose prose-slate dark:prose-invert max-w-none select-text"
                onMouseUp={handleMouseUp}
              >
                {content ? (
                  <HighlightedContent content={content} codes={sortedCodes} nodes={nodes} onRemoveCode={onRemoveCode} />
                ) : (
                  <p className="text-slate-500 dark:text-gray-400">Chưa có nội dung. Bấm Sửa để nhập hoặc dán văn bản.</p>
                )}
              </div>
            </div>
            {annotations.length > 0 && (
              <div className="mt-4 border-t border-slate-200 dark:border-gray-700 pt-4">
                <button
                  type="button"
                  onClick={() => setAnnotationsOpen((o) => !o)}
                  className="text-sm font-medium text-slate-600 dark:text-gray-400 flex items-center gap-1"
                >
                  {annotationsOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  Ghi chú trong nguồn ({annotations.length})
                </button>
                {annotationsOpen && (
                  <ul className="mt-2 space-y-2">
                    {annotations.map((a) => (
                      <li key={a.id} className="flex gap-2 items-start text-sm p-2 rounded bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
                        <span className="text-slate-500 shrink-0">"{a.excerpt}"</span>
                        <span className="text-slate-700 dark:text-gray-300">→ {a.text}</span>
                        <button
                          type="button"
                          onClick={() => onRemoveAnnotation(a.id)}
                          className="ml-auto p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

/** Thanh mã (coding stripes) bên cạnh nội dung — NVivo/Atlas/MAXQDA style */
function CodingStripes({
  contentLength,
  codes,
  nodes,
}: {
  contentLength: number
  codes: CodeRef[]
  nodes: Node[]
}) {
  const nodeIdsWithCodes = useMemo(() => {
    const set = new Set<string>()
    codes.forEach((c) => set.add(c.nodeId))
    return Array.from(set)
  }, [codes])
  if (contentLength <= 0 || nodeIdsWithCodes.length === 0) return null
  return (
    <div className="shrink-0 w-6 flex flex-col gap-0.5 py-0.5 border-r border-slate-200 dark:border-gray-700 pr-2">
      {nodeIdsWithCodes.map((nodeId) => {
        const node = nodes.find((n) => n.id === nodeId)
        const refs = codes.filter((c) => c.nodeId === nodeId).sort((a, b) => a.start - b.start)
        return (
          <div key={nodeId} className="flex items-center gap-1" title={node?.name}>
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: node?.color ?? "#94a3b8" }}
            />
            <div className="flex-1 min-w-[60px] h-3 bg-slate-100 dark:bg-gray-800 rounded overflow-hidden relative">
              {refs.map((c) => {
                const left = (c.start / contentLength) * 100
                const width = Math.max(1, (c.end - c.start) / contentLength * 100)
                return (
                  <span
                    key={c.id}
                    className="absolute top-0 bottom-0 rounded-sm"
                    style={{
                      left: `${left}%`,
                      width: `${width}%`,
                      backgroundColor: node?.color ?? "#94a3b8",
                    }}
                  />
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function HighlightedContent({
  content,
  codes,
  nodes,
  onRemoveCode,
}: {
  content: string
  codes: CodeRef[]
  nodes: Node[]
  onRemoveCode: (id: string) => void
}) {
  if (codes.length === 0) {
    return <p className="whitespace-pre-wrap">{content}</p>
  }
  const parts: { type: "text" | "code"; start: number; end: number; code?: CodeRef }[] = []
  let last = 0
  codes.forEach((c) => {
    if (c.start > last) {
      parts.push({ type: "text", start: last, end: c.start })
    }
    parts.push({ type: "code", start: c.start, end: c.end, code: c })
    last = c.end
  })
  if (last < content.length) {
    parts.push({ type: "text", start: last, end: content.length })
  }

  return (
    <p className="whitespace-pre-wrap">
      {parts.map((p, i) => {
        if (p.type === "text") {
          return <span key={i}>{content.slice(p.start, p.end)}</span>
        }
        const code = p.code!
        const node = nodes.find((n) => n.id === code.nodeId)
        return (
          <span
            key={code.id}
            className="relative group inline rounded px-0.5"
            style={{
              backgroundColor: (node?.color ?? "#94a3b8") + "40",
              borderBottom: `2px solid ${node?.color ?? "#94a3b8"}`,
            }}
            title={node?.name}
          >
            {content.slice(p.start, p.end)}
            <button
              type="button"
              onClick={() => onRemoveCode(code.id)}
              className="absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 bg-red-500 text-white rounded-full p-0.5"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        )
      })}
    </p>
  )
}
