FROM node:22-slim AS client-build
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:22-slim AS server-build
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci
COPY server/ ./
RUN npm run build

FROM node:22-slim
ENV NODE_ENV=production NPM_CONFIG_UPDATE_NOTIFIER=false DOTENV_QUIET=true
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=server-build /app/server/dist ./dist
COPY server/migrations ./migrations
COPY --from=client-build /app/client/dist /app/client/dist
USER node
EXPOSE 3001
CMD ["node", "dist/index.js"]
