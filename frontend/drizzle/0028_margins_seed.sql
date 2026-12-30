-- Margens iniciais de VPS, VDS, Storage VPS e e-mail profissional em "pricing_margins" (editáveis em Administração →
-- Financeiro). Os valores são os que já valiam: custo × 2 nos servidores (100%) e 300% no e-mail. Não sobrescreve uma
-- margem já salva. Depende da migration 0025_pricing_margins.
INSERT INTO "pricing_margins" ("supplier", "category", "margin_percent")
VALUES
  ('contabo', 'vps', 100),
  ('contabo', 'vds', 100),
  ('contabo', 'storage-vps', 100),
  ('purelymail', 'email-pro', 300)
ON CONFLICT ("supplier", "category") DO NOTHING;
