# ── Nyansapo production image ──────────────────────────────────────────────
# Multi-stage: bun installs + builds (Next 16 standalone), node serves.
# The runner carries the FULL node_modules + prisma/ folder on purpose:
# the app spawns the prisma CLI at runtime (tenant template provisioning,
# scripts/migrate-all.mjs), and standalone output alone would not include it.

FROM oven/bun:1 AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM oven/bun:1 AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Both Prisma schemas need generated clients before next build
RUN bunx --bun prisma generate --schema prisma/schema.prisma \
 && bunx --bun prisma generate --schema prisma/control.prisma \
 && bun run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Standalone server (self-contained node_modules subset), static assets and
# public files are assembled by the build script into .next/standalone
COPY --from=builder /app/.next/standalone ./.next/standalone/

# Runtime tooling the app and the entrypoint shell out to
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/package.json ./package.json

COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["node", ".next/standalone/server.js"]
