FROM node:18-alpine

# Create non-root user first
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

WORKDIR /app

# Copy package files and install dependencies as root
COPY package*.json ./
RUN npm install --only=production

# Copy source code
COPY . .

# Change ownership of only the necessary files (not node_modules)
RUN chown -R nodejs:nodejs /app/index.js /app/config.js /app/time-tools.js /app/package.json

# Switch to non-root user
USER nodejs

# Expose port
EXPOSE 3335

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3335/health', (res) => { process.exit(res.statusCode === 200 ? 0 : 1) })"

# Start the server
CMD ["node", "index.js"]
