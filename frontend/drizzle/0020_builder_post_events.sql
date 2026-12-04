-- Criador de Sites: histórico dos posts (criado, excluído, título/endereço trocado, mantido pelo servidor, publicação),
-- para entender post que some do ar. Só aditiva: cria uma tabela nova. Depende da 0010_site_builder.sql (builder_sites).
CREATE TABLE IF NOT EXISTS "builder_post_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"site_id" uuid NOT NULL,
	"user_id" uuid,
	"action" text NOT NULL,
	"post_id" text,
	"slug" text,
	"title" text,
	"detail" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "builder_post_events" ADD CONSTRAINT "builder_post_events_site_id_builder_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."builder_sites"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "builder_post_events" ADD CONSTRAINT "builder_post_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "builder_post_events_site_idx" ON "builder_post_events" USING btree ("site_id","created_at");
