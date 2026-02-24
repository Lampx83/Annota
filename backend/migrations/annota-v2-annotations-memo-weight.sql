-- Annota v2: annotations table + memo_type + codes.weight
-- Chạy trên DB đã có schema annota (sau khi đã chạy annota-tables.sql hoặc portal-embedded.sql).

-- Bảng ghi chú đoạn (annotations)
CREATE TABLE IF NOT EXISTS annota.annota_annotations (
  id         TEXT NOT NULL PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES ai_portal.users(id) ON DELETE CASCADE,
  source_id  TEXT NOT NULL,
  start      INTEGER NOT NULL,
  "end"      INTEGER NOT NULL,
  excerpt    TEXT NOT NULL DEFAULT '',
  text       TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_annota_annotations_user_id ON annota.annota_annotations(user_id);
CREATE INDEX IF NOT EXISTS idx_annota_annotations_source_id ON annota.annota_annotations(source_id);

-- Cột memo_type cho memo (memo | commentary | theory)
ALTER TABLE annota.annota_memos ADD COLUMN IF NOT EXISTS memo_type TEXT DEFAULT 'memo';

-- Cột weight và coder_id cho code (mixed methods / inter-coder)
ALTER TABLE annota.annota_codes ADD COLUMN IF NOT EXISTS weight NUMERIC;
ALTER TABLE annota.annota_codes ADD COLUMN IF NOT EXISTS coder_id TEXT;
