# Nyati Elenor 3D tour: the React tour and its backend in one image.
#   docker build -t elenor-tour .
#   docker run -d --name elenor --restart unless-stopped -p 127.0.0.1:8790:8790 --env-file backend/.env -v elenor-data:/data elenor-tour
# ---- 1 · build the React tour ----
FROM node:22-slim AS web
WORKDIR /src/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---- 2 · the backend, serving the built tour ----
FROM node:22-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8790 ELENOR_DB=/data/elenor.db TOUR_DIR=/app/frontend/dist
RUN useradd --system --uid 10001 --home /app elenor && mkdir -p /data && chown elenor /data
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/src ./src
COPY backend/tools ./tools
COPY --from=web /src/frontend/dist /app/frontend/dist
USER elenor
EXPOSE 8790
VOLUME /data
HEALTHCHECK --interval=60s --timeout=5s CMD node -e "fetch('http://127.0.0.1:8790/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "src/server.js"]
