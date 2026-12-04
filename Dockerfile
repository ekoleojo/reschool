# Multi-stage compact Dockerfile for ~£0 Google Cloud Run (europe-west1 Tier 1)
# Bakes the read-only schools.sqlite database directly into the image (~180 MB total).

FROM node:22-bookworm-slim AS deps
WORKDIR /app/web
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY web/package.json web/package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/web/node_modules ./web/node_modules
COPY web ./web
COPY data/schools.sqlite ./data/schools.sqlite
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_STANDALONE=true
ENV SCHOOLS_DB_PATH=/app/data/schools.sqlite
WORKDIR /app/web
RUN mkdir -p /app/web/public && npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=8080
ENV HOSTNAME="0.0.0.0"
ENV SCHOOLS_DB_PATH=/app/data/schools.sqlite

RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 nextjs

COPY --from=builder /app/web/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/web/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/data/schools.sqlite ./data/schools.sqlite

USER nextjs
EXPOSE 8080
CMD ["node", "server.js"]
