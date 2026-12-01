# ── Stage 1: Builder ──────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Prisma's query engine needs OpenSSL on Alpine
RUN apk add --no-cache openssl

# Install dependencies (including devDependencies for the build step)
COPY package*.json ./
RUN npm ci

# Copy application source
COPY . .

# Generate Prisma client and compile TypeScript
RUN npx prisma generate
RUN npm run build

# ── Stage 2: Production ───────────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app
ENV NODE_ENV=production

RUN apk add --no-cache openssl

# Runtime dependencies only (includes the Prisma CLI and tsx, needed to apply
# migrations and run the seed when the container starts)
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY prisma ./prisma
RUN npx prisma generate

COPY --from=builder /app/dist ./dist
COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh

USER node
EXPOSE 3000

# Applies pending migrations, seeds (idempotent), then starts the API
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "dist/server.js"]
