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

# Healthy while GET <prefix>/health answers 200, that is, while the API and its database answer.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD node -e "const p='/'+(process.env.APP_GLOBAL_PREFIX||'').replace(/^\/+|\/+$/g,'');fetch('http://127.0.0.1:'+process.env.APP_PORT+(p==='/'?'':p)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

CMD ["node", "dist/app/app/src/main.js"]
