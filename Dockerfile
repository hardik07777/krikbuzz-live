FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev && mkdir -p /app/data && chown node:node /app/data
USER node
ENV NODE_ENV=production DATABASE_PATH=/app/data/krikbuzz.sqlite PORT=4000
EXPOSE 4000
CMD ["npm","start"]
