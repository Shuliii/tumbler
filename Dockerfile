# Tumbler Studio: one image = backend API + built frontend.
#   docker build -t tumbler .
#   docker run -p 8787:8787 --env-file deploy/.env.prod -v tumbler-data:/data tumbler
# To serve it under a path on a shared domain (e.g. example.com/tumbler/):
#   docker build --build-arg BASE_PATH=/tumbler -t tumbler .

# ---- 1. build the frontend
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
COPY backend/package.json backend/
RUN npm ci
COPY shared shared
COPY frontend frontend
# BASE_PATH (build arg) bakes the URL prefix into the frontend; empty = domain root.
ARG BASE_PATH=""
RUN npm run build -w frontend

# ---- 2. runtime: backend only, production dependencies only
FROM node:26-alpine
ARG BASE_PATH=""
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8787 \
    DATA_DIR=/data \
    FRONTEND_DIR=/app/frontend/dist \
    BASE_PATH=${BASE_PATH}
WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
COPY backend/package.json backend/
RUN npm ci --omit=dev -w backend && npm cache clean --force
COPY shared shared
COPY backend/src backend/src
COPY --from=build /app/frontend/dist frontend/dist
RUN mkdir -p /data && chown node:node /data
USER node
WORKDIR /app/backend
EXPOSE 8787
# Node runs the TypeScript directly (type stripping), no compile step.
CMD ["node", "src/server.ts"]
