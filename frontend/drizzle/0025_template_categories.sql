CREATE TABLE IF NOT EXISTS "template_categories" (
  "category" text NOT NULL,
  "template_id" text PRIMARY KEY NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
