FROM node:24-bookworm-slim

WORKDIR /app
RUN npm install --global pnpm@11.29.0 \
    && mkdir .data \
    && chown node:node . .data

USER node
COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY --chown=node:node . .
RUN pnpm build

ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
EXPOSE 3000
CMD ["sh", "-c", "node scripts/setup-db.mjs && exec node .output/server/index.mjs"]
