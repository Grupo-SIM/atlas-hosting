CREATE TABLE IF NOT EXISTS "builder_live_cursors" (
  "id" text PRIMARY KEY NOT NULL,
  "mode" text DEFAULT 'off' NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  "updated_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "user_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL
);
