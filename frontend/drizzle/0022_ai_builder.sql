CREATE TABLE IF NOT EXISTS "ai_builder_subscriptions" (
  "created_at" timestamp DEFAULT now() NOT NULL,
  "current_period_end" timestamp,
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "plan" text DEFAULT 'starter' NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_builder_subscriptions_user_idx" ON "ai_builder_subscriptions" ("user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_builder_usage" (
  "created_at" timestamp DEFAULT now() NOT NULL,
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "input_tokens" integer DEFAULT 0 NOT NULL,
  "metadata" jsonb,
  "model" text NOT NULL,
  "output_tokens" integer DEFAULT 0 NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_builder_usage_user_created_idx" ON "ai_builder_usage" ("user_id", "created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_builder_credit_lots" (
  "created_at" timestamp DEFAULT now() NOT NULL,
  "credit_type" text NOT NULL,
  "expires_at" timestamp NOT NULL,
  "granted_units" integer NOT NULL,
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "remaining_units" integer NOT NULL,
  "source_reference" text NOT NULL UNIQUE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_builder_credit_lots_user_expiry_idx" ON "ai_builder_credit_lots" ("user_id", "expires_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_builder_credit_ledger" (
  "created_at" timestamp DEFAULT now() NOT NULL,
  "delta_units" integer NOT NULL,
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "metadata" jsonb,
  "reason" text NOT NULL,
  "request_id" text UNIQUE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_builder_credit_ledger_user_created_idx" ON "ai_builder_credit_ledger" ("user_id", "created_at");
