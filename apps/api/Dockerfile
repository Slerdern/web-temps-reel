FROM node:22-alpine AS base
WORKDIR /workspace
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @shiny/shared && npm run build -w @shiny/api

FROM base AS migration
CMD ["npm", "run", "db:push:container", "-w", "@shiny/api"]

FROM base AS prod-deps
RUN npm prune --omit=dev --omit=peer
RUN npm uninstall --no-save prisma -w @shiny/api

FROM node:22-alpine AS runtime
WORKDIR /workspace
ENV NODE_ENV=production
COPY --from=prod-deps /workspace/node_modules ./node_modules
COPY --from=prod-deps /workspace/packages/shared ./packages/shared
COPY --from=base /workspace/apps/api/dist ./apps/api/dist
WORKDIR /workspace/apps/api
EXPOSE 4000
CMD ["node", "dist/main.js"]
