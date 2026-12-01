-- E-mail profissional (revenda do Purelymail): domínios de e-mail e caixas contratadas.
-- Só aditiva: cria duas tabelas novas. O e-mail do Plesk (user_email_account_configs) não muda.
CREATE TABLE IF NOT EXISTS "email_pro_domains" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"domain" text NOT NULL,
	"user_id" uuid NOT NULL,
	"org_id" uuid NOT NULL,
	"dns_auto" boolean DEFAULT false NOT NULL,
	"dns_status" jsonb,
	"provider_added_at" timestamp,
	"last_error" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "email_pro_domains" ADD CONSTRAINT "email_pro_domains_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "email_pro_domains" ADD CONSTRAINT "email_pro_domains_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "email_pro_domains_domain_idx" ON "email_pro_domains" USING btree ("domain");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "email_pro_domains_user_idx" ON "email_pro_domains" USING btree ("user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "email_pro_mailboxes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"address" text NOT NULL,
	"domain_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"org_id" uuid NOT NULL,
	"plan_id" text NOT NULL,
	"term_months" integer NOT NULL,
	"price_brl" double precision NOT NULL,
	"status" text NOT NULL,
	"encrypted_password" text NOT NULL,
	"expires_at" timestamp,
	"grace_until" timestamp,
	"suspended_at" timestamp,
	"cancelled_at" timestamp,
	"initial_invoice_id" uuid,
	"last_invoice_id" uuid,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "email_pro_mailboxes" ADD CONSTRAINT "email_pro_mailboxes_domain_id_email_pro_domains_id_fk" FOREIGN KEY ("domain_id") REFERENCES "public"."email_pro_domains"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "email_pro_mailboxes" ADD CONSTRAINT "email_pro_mailboxes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "email_pro_mailboxes" ADD CONSTRAINT "email_pro_mailboxes_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "email_pro_mailboxes_address_live_idx" ON "email_pro_mailboxes" USING btree ("address") WHERE "email_pro_mailboxes"."status" <> 'cancelled';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "email_pro_mailboxes_user_idx" ON "email_pro_mailboxes" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "email_pro_mailboxes_status_expires_idx" ON "email_pro_mailboxes" USING btree ("status","expires_at");
