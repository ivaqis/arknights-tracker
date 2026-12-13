FROM node:26-trixie-slim AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

RUN npm run build

FROM node:26-trixie-slim

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

COPY --from=build /app/build ./build
COPY --from=build /app/package*.json ./
COPY --from=build /app/entrypoint.sh /app/entrypoint.sh

RUN npm ci --omit=dev && chmod +x /app/entrypoint.sh && chown -R node:node /app

USER node

EXPOSE 3000

ENTRYPOINT ["/app/entrypoint.sh"]
CMD ["node", "build"]
