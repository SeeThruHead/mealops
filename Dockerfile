# ---- deps + web build (node + pnpm, hoisted so the runtime stage can copy node_modules) ----
FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/domain/package.json packages/domain/
COPY packages/services/package.json packages/services/
COPY packages/persistence/package.json packages/persistence/
COPY packages/ui/package.json packages/ui/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --config.node-linker=hoisted
COPY packages packages
COPY apps apps
RUN cd apps/web && pnpm run build

# ---- runtime (bun) ----
FROM oven/bun:1.3-alpine
WORKDIR /app
COPY --from=build /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/packages packages
COPY --from=build /app/apps/server apps/server
COPY --from=build /app/apps/web/dist apps/web/dist
ENV MEALOPS_DB=/data/mealops.db
ENV MEALOPS_STATIC=/app/apps/web/dist
ENV PORT=8484
VOLUME /data
EXPOSE 8484
CMD ["bun", "run", "apps/server/src/main.ts"]
