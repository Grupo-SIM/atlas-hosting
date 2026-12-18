# Atlas Hosting - agent instructions

Follow applicable project conventions in [CLAUDE.md](CLAUDE.md).

## Development guides

Before creating a workspace or changing workspace dependencies, exports, or Turbo
tasks, read and follow [the project scaffolding guide](docs/development/project-scaffolding.md).
Find development guides under `docs/development/` and read those applicable to the
change. Keep guide discovery links here when adding new development guides.

- [Criador de Sites](docs/development/site-builder.md) — `packages/site-builder`, templates, editor e publicação.
- [Migrations no deploy](docs/development/migrations.md) — serviço `migrate` do `compose.production.yaml`, runner de `frontend/drizzle` e baseline.
- [Criador com IA](docs/development/ai-site-builder.md) — chat de criação, assinatura, medição de tokens e seleção do provedor.
- [Financeiro e margens](docs/development/finance.md) — Administração → Financeiro: custo dos fornecedores × preço do Atlas e margem (%) por fornecedor/categoria que reescreve os preços de VPS, domínios e e-mail.
