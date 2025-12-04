#
# Builder stage
FROM node:22-alpine AS builder

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Install dependencies using pnpm (with lockfile)
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Copy source and build
COPY . .
RUN pnpm build

# Install only production dependencies for final image
RUN rm -rf node_modules && pnpm install --prod --frozen-lockfile

# Runtime stage
FROM node:22-alpine

# Create app directory and set ownership
RUN mkdir -p /app && chown -R node:node /app

# Security: non-root user
USER node
WORKDIR /app

# Copy compiled dist and node_modules from builder
COPY --chown=node:node --from=builder /app/dist ./dist
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node package.json ./

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {r.on('data', () => {}); r.on('end', () => process.exit(r.statusCode === 200 ? 0 : 1));}).on('error', () => process.exit(1))"

CMD ["node", "dist/main.js"]
