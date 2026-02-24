export interface Folder {
  id: string
  name: string
  parentId: string | null
  createdAt: string
}

/** Giai đoạn sàng lọc (systematic review – Covidence/Rayyan style) */
export type ScreeningStage = "title_abstract" | "full_text"

/** Quyết định sàng lọc: Include / Exclude / Maybe */
export type ScreeningDecision = "included" | "excluded" | "maybe"

export interface Source {
  id: string
  name: string
  content: string
  folderId: string | null
  /** Metadata: người tham gia, thời gian, địa điểm, thuộc tính tùy chỉnh */
  metadata: Record<string, string>
  /** Loại nguồn: text (mặc định), image, pdf (file lưu MinIO) */
  type: "text" | "image" | "pdf"
  createdAt: string
  /** Key file trên MinIO (khi type = pdf hoặc từ upload) */
  fileKey?: string | null
  fileName?: string | null
  fileSize?: number | null
  /** Sàng lọc systematic review: giai đoạn (title/abstract hay full-text) */
  screeningStage?: ScreeningStage | null
  /** Quyết định: included, excluded, maybe */
  screeningDecision?: ScreeningDecision | null
  /** Lý do loại trừ (khi excluded) – có thể dùng cho PRISMA */
  screeningReason?: string | null
}

export interface Node {
  id: string
  name: string
  parentId: string | null
  description?: string
  color?: string
  createdAt: string
}

export interface CodeRef {
  id: string
  sourceId: string
  nodeId: string
  start: number
  end: number
  excerpt: string
  createdAt: string
  /** Người mã hóa (cho inter-coder agreement sau) */
  coderId?: string | null
  /** Trọng số mã (mixed methods, kiểu Dedoose) */
  weight?: number | null
}

/** Ghi chú gắn với đoạn văn (annotation) — tương tự NVivo "add as annotation" */
export interface Annotation {
  id: string
  sourceId: string
  start: number
  end: number
  excerpt: string
  text: string
  createdAt: string
}

/** Loại memo (Atlas.ti: memo, commentary, theory) */
export type MemoType = "memo" | "commentary" | "theory"

export interface Memo {
  id: string
  title: string
  content: string
  sourceId: string | null
  nodeId: string | null
  createdAt: string
  updatedAt: string
  /** Loại memo (Atlas.ti-style) */
  memoType?: MemoType
}

/** Nhóm mã — lọc/so sánh theo nhóm (Atlas.ti / NVivo code groups) */
export interface CodeGroup {
  id: string
  name: string
  nodeIds: string[]
  createdAt: string
}

export type TabId = "sources" | "nodes" | "memos" | "query"

/** Loại truy vấn: text search | word frequency | coding query | matrix | crosstab | overlap mã */
export type QueryKind = "text" | "wordfrequency" | "coding" | "matrix" | "crosstab" | "overlap"
