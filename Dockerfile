FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# /app belongs to root: the app can only write uploads into a folder made for it.
RUN mkdir -p uploads/media && chown -R node:node uploads
USER node
EXPOSE 8000
CMD ["node", "dist/main"]
