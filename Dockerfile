# ── Build stage ──────────────────────────────────────────────────────────────
FROM node:24.22.1-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --legacy-peer-deps
COPY . .
# URL de la API de ESTE ambiente. Railway pasa las variables del servicio como build args:
# defínela en cada ambiente (development / production). Sin ella el build falla a propósito.
ARG API_URL
RUN node scripts/set-api-url.mjs
RUN npm run build

# ── Production stage (nginx) ─────────────────────────────────────────────────
FROM nginx:alpine AS production
COPY --from=builder /app/dist/frontend-web/browser /usr/share/nginx/html
# Los .template se procesan con envsubst al iniciar y generan conf.d/default.conf
COPY nginx.conf /etc/nginx/templates/default.conf.template
ENV PORT=80
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
