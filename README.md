# Horizon

A split-horizon DNS & Unbound RPZ manager running on **Bunny Edge Scripting** (Deno) + **Bunny Database** (managed libSQL) with a self-hosted Hono + HTMX + Tabler UI. Publishes record sets and merged site views as **Unbound RPZ** zone files (`/rpz/*`) and **AdGuard Home** filter rules (`/filter/*`).

## Supported record types

- `A`, `AAAA`, `CNAME`, `HTTPS`, `SVCB`, `MX`, `PTR`, `SRV`, `TXT`, `NXDOMAIN`, `REFUSED`
- `HTTPS`/`SVCB` records support `alpn`, `port`, `ipv4hint`, `ipv6hint`, and `no-default-alpn`. Unbound RPZ output emits the full quoted `alpn="h2,h3"`, while AdGuard Home filter output emits only the first token for AGH compatibility.

## Endpoints

| Route                                                        | Auth                            | Description                        |
| ------------------------------------------------------------ | ------------------------------- | ---------------------------------- |
| `/`, `/ui/*`, `/api/*`                                       | Kanidm OIDC (`@hono/oidc-auth`) | Admin UI & JSON API                |
| `/rpz.zone`, `/rpz/:slug.zone`, `/rpz/site/:slug.zone`       | `?token=<key>` (or OIDC cookie) | Unbound RPZ zone files             |
| `/filter.txt`, `/filter/:slug.txt`, `/filter/site/:slug.txt` | `?token=<key>` (or OIDC cookie) | AdGuard Home filter rules (legacy) |

All `/rpz*` and `/filter*` endpoints return `Content-Type: text/plain; charset=utf-8` and `Cache-Control: no-store`.

## Database setup (Bunny Database / libSQL)

Migrations live in `drizzle/migrations`.

```bash
bunny db create --name horizon --primary DE --link --token --save-env
bunny db migrations apply --dir drizzle/migrations
```

To migrate existing data from a Cloudflare D1 export:

```bash
tsx scripts/convert-d1-dump.ts d1-export.sql horizon-import.sql
bunny db shell -e horizon-import.sql
```

## Development

1. Copy `.env.example` to `.env` and set `BUNNY_DATABASE_URL`, `BUNNY_DATABASE_AUTH_TOKEN`, and `OIDC_*` variables (or `DEV_BYPASS_AUTH=true` for local UI testing without Kanidm).
2. Install dependencies with `pnpm install`.
3. Run a local libSQL server (e.g., `turso dev --db-file local.db`) or point at a dev Bunny Database.
4. Start the dev server with `pnpm run dev`.

## Build & Deploy (Bunny Edge Scripting)

```bash
pnpm run build
bunny scripts create horizon --type standalone --domain horizon.lochnair.net
bunny scripts deploy dist/index.js
```

Configure the linked Bunny Pull Zone with **Bypass Cache** (or caching disabled) so `?token=` queries, SOA serials, and OIDC sessions are never cached at the edge.
