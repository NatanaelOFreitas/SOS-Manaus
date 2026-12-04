# ---------- Etapa 1: build ----------
FROM node:22-alpine AS build
RUN apk add --no-cache openssl
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx prisma generate && npm run build && test -f dist/main.js

# ---------- Etapa 2: execução ----------
FROM node:22-alpine
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/tsconfig.json ./
COPY docker-entrypoint.sh ./
# Converte quebras de linha do Windows (CRLF), caso o arquivo tenha sido editado lá
RUN sed -i 's/\r$//' docker-entrypoint.sh && chmod +x docker-entrypoint.sh

EXPOSE 3000
# Aplica as migrações, roda o seed (idempotente) e sobe a API, com log por etapa
CMD ["./docker-entrypoint.sh"]
