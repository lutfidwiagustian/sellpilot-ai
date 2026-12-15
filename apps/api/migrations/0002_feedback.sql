-- SellPilot AI v1.0 — Week 2 Seller Feedback Table Migration

CREATE TABLE IF NOT EXISTS feedback_submissions (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  device_hash TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  message TEXT NOT NULL,
  platform_context TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback_submissions(created_at);
