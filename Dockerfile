# Instalación de dependencias de producción
FROM node:20-alpine AS production-dependencies
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Imagen final sin herramientas ni dependencias de desarrollo
FROM node:20-alpine AS runtime
ENV NODE_ENV=production \
    UPLOAD_DIR=/app/uploads
WORKDIR /app
COPY --from=production-dependencies --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package*.json ./
COPY --chown=node:node src ./src
RUN mkdir -p /app/uploads /app/logs && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
