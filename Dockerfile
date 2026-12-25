FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm@11.25.0 --ignore-scripts && pnpm install --frozen-lockfile --ignore-scripts --prod

FROM node:24-alpine
WORKDIR /app
RUN apk add --no-cache chromium font-noto-cjk
COPY --from=deps /app/node_modules ./node_modules
COPY package.json bot.js query.js dex.js field.js tools.js group.js card.js smoke.js ./
COPY test ./test
ENV QQBOT_BROWSER_PATH=/usr/bin/chromium QQBOT_IMAGES=1 QQBOT_STATE_DIR=/state HOME=/tmp
USER node
RUN node --test
CMD ["node","bot.js"]
