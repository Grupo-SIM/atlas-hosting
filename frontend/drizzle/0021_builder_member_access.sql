-- Criador de Sites: nível de acesso de cada usuário da conta (subconta) — Administrador, Editor (com as funções
-- marcadas) ou Visualizador. Só aditiva: cria uma tabela nova. Sem ela, as subcontas continuam "só posts" como antes.
-- Depende da tabela "users".
CREATE TABLE IF NOT EXISTS "builder_member_access" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"role" text DEFAULT 'editor' NOT NULL,
	"permissions" text[] DEFAULT '{}'::text[] NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "builder_member_access" ADD CONSTRAINT "builder_member_access_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "builder_member_access" ADD CONSTRAINT "builder_member_access_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
