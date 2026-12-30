-- Domínios: a margem passa a viver só em "pricing_margins" (editável em Administração → Financeiro). Valor inicial: 30%,
-- o que valia antes. Não sobrescreve uma margem já salva. Depende da migration 0025_pricing_margins.
INSERT INTO "pricing_margins" ("supplier", "category", "margin_percent")
VALUES ('namecheap', 'domains', 30)
ON CONFLICT ("supplier", "category") DO NOTHING;
