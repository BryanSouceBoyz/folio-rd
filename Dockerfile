FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY web web
COPY server server
COPY drizzle drizzle
COPY scripts scripts
COPY tests tests
RUN npm run build && npm test

FROM node:24-slim
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/dist/local-assets.json ./dist/local-assets.json
COPY --from=build /app/server ./server
COPY --from=build /app/drizzle ./drizzle
RUN mkdir /app/data && chown node:node /app/data
USER node
EXPOSE 3000
CMD ["node", "server/local.ts"]
