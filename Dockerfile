FROM node:20-slim

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --production

COPY tsconfig.json ./
COPY src/ ./src/

RUN npm run build

# The MCP server runs on stdio, so no port exposure needed
ENTRYPOINT ["node", "build/index.js"]
