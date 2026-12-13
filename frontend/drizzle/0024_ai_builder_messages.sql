CREATE TABLE IF NOT EXISTS "ai_builder_messages" (
  "content" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "role" text NOT NULL,
  "site_id" uuid NOT NULL REFERENCES "builder_sites"("id") ON DELETE cascade,
  "steps" jsonb
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_builder_messages_site_created_idx" ON "ai_builder_messages" ("site_id", "created_at");
