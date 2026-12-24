# 올려서 운영할 서버예요. 올리는 법은 docs/hosting.md에 있어요.
FROM node:24.24.0-slim AS base

FROM base AS build
WORKDIR /pdd
COPY node/package.json node/package-lock.json node/.npmrc node/
COPY admin/package.json admin/package-lock.json admin/.npmrc admin/
RUN npm --prefix node ci && npm --prefix admin ci
COPY . .
RUN npm --prefix node run build \
  && npm --prefix node run bundle \
  && npm --prefix admin run api \
  && npm --prefix admin run build \
  && mv admin/dist .build/hosted/admin

FROM base
RUN install --directory --owner=node --group=node /data
COPY --from=build /pdd/.build/hosted /srv
USER node
ENV PDD_DATA=/data PORT=3000 ADMIN_PORT=3001
EXPOSE 3000 3001
VOLUME /data
CMD ["node", "/srv/node/hosted.mjs"]
