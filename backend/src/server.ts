/**
 * Annota Backend – API cho frontend Annota.
 * Cung cấp: upload file (MinIO), CRUD dữ liệu (PostgreSQL ai_portal.annota_*).
 */
import "dotenv/config"
import express, { Request, Response } from "express"
import cors from "cors"
import annotaRouter from "./routes/annota"

const PORT = Number(process.env.PORT) || 3002
const app = express()

const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:5173"
app.use(
  cors({
    origin: corsOrigin.includes(",") ? corsOrigin.split(",").map((s) => s.trim()) : corsOrigin,
    credentials: true,
  })
)
app.use(express.json({ limit: "50mb" }))
app.use(express.urlencoded({ extended: true, limit: "50mb" }))

app.get("/health", async (_req: Request, res: Response) => {
  try {
    const { query } = await import("./lib/db")
    await query("SELECT 1")
    res.json({ status: "ok", service: "annota-backend" })
  } catch (e: any) {
    res.status(503).json({ status: "error", error: e?.message })
  }
})

app.use("/api/annota", annotaRouter)

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Not Found" })
})

app.listen(PORT, () => {
  console.log(`[annota-backend] API: http://localhost:${PORT}/api`)
})
