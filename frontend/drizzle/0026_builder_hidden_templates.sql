CREATE TABLE IF NOT EXISTS "builder_hidden_templates" (
  "hidden_at" timestamp DEFAULT now() NOT NULL,
  "hidden_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "template_id" text PRIMARY KEY NOT NULL
);
