# ---- build web ----
FROM oven/bun:1.3-alpine AS webbuild
WORKDIR /app
COPY package.json pnpm-workspace.yaml ./
COPY packages/domain/package.json packages/domain/
COPY packages/db/package.json packages/db/
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
RUN bun install --no-save
COPY packages packages
COPY apps/web apps/web
RUN cd apps/web && bun run build

# ---- runtime ----
FROM oven/bun:1.3-alpine
WORKDIR /app
COPY package.json pnpm-workspace.yaml ./
COPY packages/domain/package.json packages/domain/
COPY packages/db/package.json packages/db/
COPY apps/server/package.json apps/server/
RUN bun install --no-save --production
COPY packages packages
COPY apps/server apps/server
COPY --from=webbuild /app/apps/web/dist apps/web/dist
ENV MEALOPS_DB=/data/mealops.db
ENV MEALOPS_STATIC=/app/apps/web/dist
ENV PORT=8484
VOLUME /data
EXPOSE 8484
CMD ["bun", "run", "apps/server/src/main.ts"]
