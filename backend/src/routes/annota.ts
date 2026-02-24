/**
 * Annota API: file MinIO (prefix annota/{userId}/), metadata + text trong DB.
 * Auth: NextAuth JWT (cookie) khi có NEXTAUTH_SECRET; không thì header X-User-Id (dev).
 */
import { Router, Request, Response } from "express"
import { getToken } from "next-auth/jwt"
import multer from "multer"
import crypto from "crypto"
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3"
import { Readable } from "stream"
import { query } from "../lib/db"
import { parseCookies } from "../lib/parse-cookies"

/** Schema cho bảng Annota: khi nhúng Portal dùng "annota", standalone có thể set ANNOTA_SCHEMA (mặc định annota). */
const ANNOTA_SCHEMA = (process.env.ANNOTA_SCHEMA || "annota").replace(/[^a-z0-9_]/gi, "") || "annota"

const router = Router()
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } })

function paramStr(p: string | string[] | undefined): string {
  return Array.isArray(p) ? p[0] ?? "" : p ?? ""
}

async function getCurrentUserId(req: Request): Promise<string | null> {
  const secret = process.env.NEXTAUTH_SECRET
  if (secret) {
    const cookies = parseCookies(req.headers.cookie)
    const token = await getToken({
      req: { cookies, headers: req.headers } as any,
      secret,
    })
    const id = (token as { id?: string })?.id
    if (id) return id
  }
  const fromHeader = (req.headers["x-user-id"] as string)?.trim()
  if (fromHeader && /^[0-9a-f-]{36}$/i.test(fromHeader)) return fromHeader
  return null
}

function requireAuth(req: Request, res: Response, next: () => void) {
  getCurrentUserId(req).then((userId) => {
    if (!userId) {
      res.status(401).json({ error: "Chưa đăng nhập" })
      return
    }
    ;(req as any).annotaUserId = userId
    next()
  })
}

router.use(requireAuth)

function getS3Config() {
  return {
    endpoint: process.env.MINIO_ENDPOINT || "localhost",
    port: process.env.MINIO_PORT || "9000",
    region: process.env.AWS_REGION || "us-east-1",
    accessKey: process.env.MINIO_ACCESS_KEY || "",
    secretKey: process.env.MINIO_SECRET_KEY || "",
    bucket: process.env.MINIO_BUCKET_NAME || "portal",
    endpointPublic: process.env.MINIO_ENDPOINT_PUBLIC || process.env.MINIO_ENDPOINT || "localhost",
  }
}

function getS3Client(): S3Client {
  const { endpoint, port, region, accessKey, secretKey } = getS3Config()
  return new S3Client({
    endpoint: `http://${endpoint}:${port}`,
    region,
    credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
    forcePathStyle: true,
  })
}

async function extractTextFromBuffer(buf: Buffer, filename: string, mimeType: string): Promise<string> {
  const ext = (filename.split(".").pop() || "").toLowerCase()
  if (mimeType === "text/plain" || ext === "txt" || ext === "md" || ext === "csv") return buf.toString("utf-8")
  if (mimeType === "application/pdf" || ext === "pdf") {
    try {
      const pdfParse = (await import("pdf-parse")).default
      const data = await pdfParse(buf)
      return (data?.text ?? "").trim()
    } catch {
      return ""
    }
  }
  if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || ext === "docx") {
    try {
      const mammoth = await import("mammoth")
      const result = await mammoth.default.extractRawText({ buffer: buf })
      return (result?.value ?? "").trim()
    } catch {
      return ""
    }
  }
  return ""
}

router.post("/upload", upload.single("file"), async (req: Request, res: Response) => {
  try {
    const userId = (req as any).annotaUserId as string
    const file = req.file
    if (!file || !file.buffer?.length) return res.status(400).json({ error: "Không có file" })

    const cfg = getS3Config()
    const hash = crypto.createHash("sha256").update(file.buffer).digest("hex")
    const parts = (file.originalname || "file").split(".")
    const ext = parts.length > 1 ? "." + parts.pop()!.toLowerCase() : ""
    const key = `annota/${userId}/${hash}${ext}`
    const s3 = getS3Client()

    try {
      await s3.send(new HeadObjectCommand({ Bucket: cfg.bucket, Key: key }))
    } catch {
      await s3.send(
        new PutObjectCommand({
          Bucket: cfg.bucket,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype || "application/octet-stream",
        })
      )
    }

    const extractedText = await extractTextFromBuffer(file.buffer, file.originalname || "", file.mimetype || "")
    const baseUrl = `http://${cfg.endpointPublic}:${cfg.port}/${cfg.bucket}`

    res.json({
      key,
      downloadUrl: `${baseUrl}/${key}`,
      extractedText,
      fileName: file.originalname || "file",
      fileSize: file.size,
      mimeType: file.mimetype || "application/octet-stream",
    })
  } catch (err: any) {
    console.error("❌ Annota upload error:", err)
    res.status(500).json({ error: err?.message || "Upload thất bại" })
  }
})

router.get("/files", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).annotaUserId as string
    const prefix = `annota/${userId}/`
    const cfg = getS3Config()
    const list = await getS3Client().send(
      new ListObjectsV2Command({ Bucket: cfg.bucket, Prefix: prefix, MaxKeys: 500 })
    )
    const files = (list.Contents || []).map((obj) => ({
      key: obj.Key!,
      size: obj.Size || 0,
      lastModified: obj.LastModified?.toISOString() || null,
    }))
    res.json({ files })
  } catch (err: any) {
    console.error("❌ Annota list files error:", err)
    res.status(500).json({ error: err?.message || "Lỗi danh sách file" })
  }
})

router.get("/download/:key(*)", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).annotaUserId as string
    const key = decodeURIComponent(paramStr(req.params.key))
    if (!key.startsWith(`annota/${userId}/`)) return res.status(403).json({ error: "Không có quyền truy cập file này" })

    const cfg = getS3Config()
    const response = await getS3Client().send(new GetObjectCommand({ Bucket: cfg.bucket, Key: key }))
    const contentType = response.ContentType || "application/octet-stream"
    const filename = key.split("/").pop() || "file"
    res.setHeader("Content-Type", contentType)
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`)
    if (response.ContentLength) res.setHeader("Content-Length", String(response.ContentLength))

    if (response.Body instanceof Readable) response.Body.pipe(res)
    else if (response.Body) {
      const chunks: Uint8Array[] = []
      for await (const chunk of response.Body as any) chunks.push(chunk)
      res.send(Buffer.concat(chunks))
    } else res.status(404).json({ error: "File trống" })
  } catch (err: any) {
    if (err.name === "NoSuchKey" || err.$metadata?.httpStatusCode === 404)
      return res.status(404).json({ error: "File không tồn tại" })
    console.error("❌ Annota download error:", err)
    res.status(500).json({ error: err?.message || "Tải file thất bại" })
  }
})

router.delete("/file/:key(*)", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).annotaUserId as string
    const key = decodeURIComponent(paramStr(req.params.key))
    if (!key.startsWith(`annota/${userId}/`)) return res.status(403).json({ error: "Không có quyền xóa file này" })
    const cfg = getS3Config()
    await getS3Client().send(new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key }))
    res.json({ status: "success" })
  } catch (err: any) {
    console.error("❌ Annota delete file error:", err)
    res.status(500).json({ error: err?.message || "Xóa file thất bại" })
  }
})

router.get("/data", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).annotaUserId as string

    const [folders, sources, nodes, codes, memos, annotations] = await Promise.all([
      query(`SELECT id, name, parent_id AS "parentId", created_at AS "createdAt" FROM ${ANNOTA_SCHEMA}.annota_folders WHERE user_id = $1::uuid ORDER BY created_at`, [userId]),
      query(`SELECT id, name, content, folder_id AS "folderId", metadata, type, file_key AS "fileKey", file_name AS "fileName", file_size AS "fileSize", created_at AS "createdAt" FROM ${ANNOTA_SCHEMA}.annota_sources WHERE user_id = $1::uuid ORDER BY created_at`, [userId]),
      query(`SELECT id, name, parent_id AS "parentId", description, color, created_at AS "createdAt" FROM ${ANNOTA_SCHEMA}.annota_nodes WHERE user_id = $1::uuid ORDER BY created_at`, [userId]),
      query(`SELECT id, source_id AS "sourceId", node_id AS "nodeId", start, "end", excerpt, created_at AS "createdAt", weight, coder_id AS "coderId" FROM ${ANNOTA_SCHEMA}.annota_codes WHERE user_id = $1::uuid ORDER BY created_at`, [userId]),
      query(`SELECT id, title, content, source_id AS "sourceId", node_id AS "nodeId", COALESCE(memo_type, 'memo') AS "memoType", created_at AS "createdAt", updated_at AS "updatedAt" FROM ${ANNOTA_SCHEMA}.annota_memos WHERE user_id = $1::uuid ORDER BY created_at`, [userId]),
      query(`SELECT id, source_id AS "sourceId", start, "end", excerpt, text, created_at AS "createdAt" FROM ${ANNOTA_SCHEMA}.annota_annotations WHERE user_id = $1::uuid ORDER BY created_at`, [userId]).catch(() => ({ rows: [] })),
    ])

    res.json({
      folders: folders.rows,
      sources: sources.rows,
      nodes: nodes.rows,
      codes: codes.rows,
      memos: memos.rows,
      annotations: Array.isArray(annotations?.rows) ? annotations.rows : [],
    })
  } catch (err: any) {
    console.error("❌ Annota GET data error:", err)
    res.status(500).json({ error: err?.message || "Lỗi tải dữ liệu" })
  }
})

router.post("/data", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).annotaUserId as string
    const body = req.body || {}

    if (Array.isArray(body.folders)) {
      await query(`DELETE FROM ${ANNOTA_SCHEMA}.annota_folders WHERE user_id = $1::uuid`, [userId])
      for (const f of body.folders) {
        await query(
          `INSERT INTO ${ANNOTA_SCHEMA}.annota_folders (id, user_id, name, parent_id, created_at) VALUES ($1, $2::uuid, $3, $4, $5::timestamptz) ON CONFLICT (id) DO UPDATE SET name = $3, parent_id = $4`,
          [f.id, userId, f.name || "", f.parentId ?? null, f.createdAt || new Date().toISOString()]
        )
      }
    }
    if (Array.isArray(body.sources)) {
      await query(`DELETE FROM ${ANNOTA_SCHEMA}.annota_sources WHERE user_id = $1::uuid`, [userId])
      for (const s of body.sources) {
        await query(
          `INSERT INTO ${ANNOTA_SCHEMA}.annota_sources (id, user_id, name, content, folder_id, metadata, type, file_key, file_name, file_size, created_at) VALUES ($1, $2::uuid, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11::timestamptz) ON CONFLICT (id) DO UPDATE SET name = $3, content = $4, folder_id = $5, metadata = $6::jsonb, type = $7, file_key = $8, file_name = $9, file_size = $10`,
          [
            s.id,
            userId,
            s.name || "",
            s.content ?? "",
            s.folderId ?? null,
            JSON.stringify(s.metadata || {}),
            s.type || "text",
            s.fileKey ?? null,
            s.fileName ?? null,
            s.fileSize ?? null,
            s.createdAt || new Date().toISOString(),
          ]
        )
      }
    }
    if (Array.isArray(body.nodes)) {
      await query(`DELETE FROM ${ANNOTA_SCHEMA}.annota_nodes WHERE user_id = $1::uuid`, [userId])
      for (const n of body.nodes) {
        await query(
          `INSERT INTO ${ANNOTA_SCHEMA}.annota_nodes (id, user_id, name, parent_id, description, color, created_at) VALUES ($1, $2::uuid, $3, $4, $5, $6, $7::timestamptz) ON CONFLICT (id) DO UPDATE SET name = $3, parent_id = $4, description = $5, color = $6`,
          [n.id, userId, n.name || "", n.parentId ?? null, n.description ?? null, n.color ?? null, n.createdAt || new Date().toISOString()]
        )
      }
    }
    if (Array.isArray(body.codes)) {
      await query(`DELETE FROM ${ANNOTA_SCHEMA}.annota_codes WHERE user_id = $1::uuid`, [userId])
      for (const c of body.codes) {
        await query(
          `INSERT INTO ${ANNOTA_SCHEMA}.annota_codes (id, user_id, source_id, node_id, start, "end", excerpt, created_at, weight, coder_id) VALUES ($1, $2::uuid, $3, $4, $5, $6, $7, $8::timestamptz, $9, $10) ON CONFLICT (id) DO UPDATE SET start = $5, "end" = $6, excerpt = $7, weight = $9, coder_id = $10`,
          [c.id, userId, c.sourceId, c.nodeId, c.start, c.end, c.excerpt ?? "", c.createdAt || new Date().toISOString(), c.weight ?? null, c.coderId ?? null]
        )
      }
    }
    if (Array.isArray(body.memos)) {
      await query(`DELETE FROM ${ANNOTA_SCHEMA}.annota_memos WHERE user_id = $1::uuid`, [userId])
      for (const m of body.memos) {
        const memoType = m.memoType && ["memo", "commentary", "theory"].includes(m.memoType) ? m.memoType : "memo"
        await query(
          `INSERT INTO ${ANNOTA_SCHEMA}.annota_memos (id, user_id, title, content, source_id, node_id, memo_type, created_at, updated_at) VALUES ($1, $2::uuid, $3, $4, $5, $6, $7, $8::timestamptz, $9::timestamptz) ON CONFLICT (id) DO UPDATE SET title = $3, content = $4, source_id = $5, node_id = $6, memo_type = $7, updated_at = $9::timestamptz`,
          [m.id, userId, m.title || "", m.content ?? "", m.sourceId ?? null, m.nodeId ?? null, memoType, m.createdAt || new Date().toISOString(), m.updatedAt || new Date().toISOString()]
        )
      }
    }
    if (Array.isArray(body.annotations)) {
      try {
        await query(`DELETE FROM ${ANNOTA_SCHEMA}.annota_annotations WHERE user_id = $1::uuid`, [userId])
        for (const a of body.annotations) {
          await query(
            `INSERT INTO ${ANNOTA_SCHEMA}.annota_annotations (id, user_id, source_id, start, "end", excerpt, text, created_at) VALUES ($1, $2::uuid, $3, $4, $5, $6, $7, $8::timestamptz) ON CONFLICT (id) DO UPDATE SET start = $4, "end" = $5, excerpt = $6, text = $7`,
            [a.id, userId, a.sourceId, a.start, a.end, a.excerpt ?? "", a.text ?? "", a.createdAt || new Date().toISOString()]
          )
        }
      } catch (err: any) {
        if (err?.code !== "42P01") throw err
      }
    }

    res.json({ status: "success" })
  } catch (err: any) {
    console.error("❌ Annota POST data error:", err)
    res.status(500).json({ error: err?.message || "Lỗi lưu dữ liệu" })
  }
})

export default router
