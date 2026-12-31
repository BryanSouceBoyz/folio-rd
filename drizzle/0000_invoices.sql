CREATE TABLE IF NOT EXISTS invoices (
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  number INTEGER NOT NULL CHECK(number > 0),
  signature TEXT NOT NULL,
  document TEXT NOT NULL CHECK(json_valid(document)),
  revision INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(owner, id),
  UNIQUE(owner, number)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS ix_repeat ON invoices(owner, signature, number);
