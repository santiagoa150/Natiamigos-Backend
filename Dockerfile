# Builds the API into a production image. Configuration comes from environment variables at runtime
# (see app/src/.env.example): no .env file is copied into the image.
#
#   docker build -t natiamigos-backend .
#   docker run --env-file <file> -p 4000:4000 natiamigos-backend

FROM node:24.16.0-alpine AS builder

WORKDIR /app

COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --ignore-scripts

COPY . .
RUN yarn nest build main

FROM node:24.16.0-alpine AS runner

ENV NODE_ENV=production

WORKDIR /app

COPY package.json yarn.lock ./
# --ignore-scripts skips the "prepare" script (husky, a dev dependency). argon2 loads its prebuilt binary at runtime.
RUN yarn install --production --frozen-lockfile --ignore-scripts && yarn cache clean

COPY --from=builder /app/dist/app ./dist/app

USER node

CMD ["node", "dist/app/app/src/main.js"]
