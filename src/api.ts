/**
 * Annota API client: gọi backend Annota (upload MinIO, đồng bộ dữ liệu).
 * - Khi nhúng trong Portal: base = '' → gọi /api/annota (backend Portal).
 * - Khi chạy standalone: set VITE_ANNOTA_API_URL (vd. http://localhost:3002) → gọi backend Annota riêng.
 */
const base = (typeof import.meta !== "undefined" && import.meta.env?.VITE_ANNOTA_API_URL) || ""
const API_BASE = `${String(base).replace(/\/+$/, "")}/api/annota`

function getOpts(method: string, body?: unknown): RequestInit {
  const opts: RequestInit = {
    method,
    credentials: "include",
    headers: {} as Record<string, string>,
  }
  if (body !== undefined) {
    if (body instanceof FormData) {
      opts.body = body
      // Don't set Content-Type for FormData (browser sets boundary)
    } else {
      ;(opts.headers as Record<string, string>)["Content-Type"] = "application/json"
      opts.body = JSON.stringify(body)
    }
  }
  return opts
}

export interface UploadResult {
  key: string
  downloadUrl: string
  extractedText: string
  fileName: string
  fileSize: number
  mimeType: string
}

/** Upload file lên MinIO (backend trích xuất text từ PDF/DOCX/TXT). */
export async function uploadFile(file: File): Promise<UploadResult> {
  const form = new FormData()
  form.append("file", file)
  const res = await fetch(`${API_BASE}/upload`, getOpts("POST", form))
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err?.error || "Upload thất bại")
  }
  return res.json()
}

/** Kiểm tra có dùng backend được không (đã đăng nhập Portal hoặc backend Annota đang chạy). */
export async function checkBackendAvailable(): Promise<boolean> {
  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 4000)
    const res = await fetch(`${API_BASE}/data`, {
      method: "GET",
      credentials: "include",
      signal: controller.signal,
    })
    clearTimeout(timeoutId)
    return res.ok
  } catch {
    return false
  }
}

export interface AnnotaData {
  folders: Array<{ id: string; name: string; parentId: string | null; createdAt: string }>
  sources: Array<{
    id: string
    name: string
    content: string
    folderId: string | null
    metadata: Record<string, string>
    type: string
    fileKey?: string | null
    fileName?: string | null
    fileSize?: number | null
    createdAt: string
  }>
  nodes: Array<{ id: string; name: string; parentId: string | null; description?: string; color?: string; createdAt: string }>
  codes: Array<{ id: string; sourceId: string; nodeId: string; start: number; end: number; excerpt: string; createdAt: string; weight?: number | null; coderId?: string | null }>
  memos: Array<{ id: string; title: string; content: string; sourceId: string | null; nodeId: string | null; memoType?: string; createdAt: string; updatedAt: string }>
  annotations?: Array<{ id: string; sourceId: string; start: number; end: number; excerpt: string; text: string; createdAt: string }>
}

/** Tải toàn bộ dữ liệu Annota từ backend. */
export async function loadData(): Promise<AnnotaData> {
  const res = await fetch(`${API_BASE}/data`, getOpts("GET"))
  if (!res.ok) {
    if (res.status === 401) throw new Error("Chưa đăng nhập")
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err?.error || "Tải dữ liệu thất bại")
  }
  return res.json()
}

/** Lưu toàn bộ dữ liệu lên backend (replace). */
export async function saveData(data: {
  folders?: AnnotaData["folders"]
  sources?: AnnotaData["sources"]
  nodes?: AnnotaData["nodes"]
  codes?: AnnotaData["codes"]
  memos?: AnnotaData["memos"]
  annotations?: AnnotaData["annotations"]
}): Promise<void> {
  const res = await fetch(`${API_BASE}/data`, getOpts("POST", data))
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err?.error || "Lưu dữ liệu thất bại")
  }
}

/** URL tải file (qua backend proxy, có kiểm tra quyền). */
export function getDownloadUrl(key: string): string {
  return `${API_BASE}/download/${encodeURIComponent(key)}`
}
