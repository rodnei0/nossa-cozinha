# Monta a tela e o servidor e roda só o servidor, que também entrega a tela.
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY web/package.json web/
COPY server/package.json server/
RUN pnpm install --frozen-lockfile
COPY comum comum
COPY web web
COPY server server
RUN pnpm --filter web build && pnpm --filter server build
# Só as dependências de produção do servidor.
RUN rm -rf node_modules web/node_modules server/node_modules \
 && pnpm install --frozen-lockfile --prod --filter server

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server/node_modules ./server/node_modules
COPY --from=build /app/server/package.json ./server/package.json
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/server/drizzle ./server/drizzle
COPY --from=build /app/web/dist ./web/dist
USER node
EXPOSE 3001
CMD ["node", "server/dist/server/src/index.js"]
