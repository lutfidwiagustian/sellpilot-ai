-- SellPilot AI v1.0 — Email OTP Verification Challenges

CREATE TABLE IF NOT EXISTS email_otp_challenges (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at DATETIME NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
