# Multi-stage build for New Year's Eve Quiz App

# Stage 1: Builder
FROM --platform=linux/amd64 node:24-alpine AS builder

WORKDIR /app

# Install build dependencies for native modules
RUN apk add --no-cache python3 make g++ file

# Copy package files
COPY backend/package.json ./backend/

# Install dependencies
WORKDIR /app/backend
RUN npm install --omit=dev && \
    ls -la node_modules/better-sqlite3/build/Release/ && \
    echo "Verifying binary architecture..." && \
    file node_modules/better-sqlite3/build/Release/better_sqlite3.node

# Stage 2: Production
FROM --platform=linux/amd64 node:24-alpine

WORKDIR /app

# Copy dependencies from builder
COPY --from=builder /app/backend/node_modules ./backend/node_modules

# Copy application code
COPY backend/ ./backend/
COPY frontend/public/ ./frontend/public/
COPY data/questions.json ./data/questions.json

# Create directory for SQLite database with proper permissions
RUN mkdir -p /app/data/db && \
    chown -R node:node /app

# Switch to non-root user
USER node

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1))" || exit 1

# Start application
CMD ["node", "backend/server.js"]
