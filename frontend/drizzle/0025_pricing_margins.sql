-- Financeiro: margem (% sobre o custo) por fornecedor e categoria. Só aditiva: cria uma tabela nova. Sem ela (ou sem
-- linhas), os preços seguem como antes. Depende da tabela "users".
CREATE TABLE IF NOT EXISTS "pricing_margins" (
	"supplier" text NOT NULL,
	"category" text DEFAULT '*' NOT NULL,
	"margin_percent" double precision NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "pricing_margins_supplier_category_pk" PRIMARY KEY("supplier","category")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "pricing_margins" ADD CONSTRAINT "pricing_margins_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
