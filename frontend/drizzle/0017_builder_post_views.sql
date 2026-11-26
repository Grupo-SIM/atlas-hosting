-- Criador de Sites: visualizações dos posts dos sites publicados, por dia (blocos "Mais lidos").
-- Só aditiva: cria uma tabela nova. Depende da 0010_site_builder.sql (builder_sites).
CREATE TABLE IF NOT EXISTS "builder_post_views" (
	"site_id" uuid NOT NULL,
	"post_id" text NOT NULL,
	"day" date NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "builder_post_views_site_id_post_id_day_pk" PRIMARY KEY("site_id","post_id","day")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "builder_post_views" ADD CONSTRAINT "builder_post_views_site_id_builder_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."builder_sites"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "builder_post_views_site_day_idx" ON "builder_post_views" USING btree ("site_id","day");
