# syntax=docker/dockerfile:1

FROM node:24-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY .babelrc prisma7.config.ts ./
COPY prisma ./prisma
COPY src ./src

# Cleanly generate Prisma Client and compile Backend source (+ copy generated Prisma client)
RUN npx prisma generate --config prisma7.config.ts && npx babel ./src -d ./build/src --copy-files

FROM node:24-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV BUILD_MODE=production
ENV PORT=3000

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY prisma ./prisma
COPY prisma7.config.ts ./
COPY --from=builder /app/build ./build

RUN mkdir -p /app/uploads && chown -R node:node /app
USER node

EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/v1/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["sh", "-c", "npx prisma migrate deploy --config prisma7.config.ts && node ./build/src/server.js"]
