# NestJS API → Render 무료 (ADR-0002, ADR-0007)
# 빌드 컨텍스트 = 저장소 루트 (packages/shared 포함): docker build -f apps/api/Dockerfile .
FROM node:24-slim AS build
WORKDIR /repo
RUN corepack enable
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter @caddy-haru/api...
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @caddy-haru/api... run build \
 && pnpm deploy --filter @caddy-haru/api --prod --legacy /out
# legacy deploy는 workspace 패키지를 /repo/packages/shared로 가는 심볼릭 링크로만 남긴다.
# 최종 단계에는 /repo가 없으므로 실제 파일(package.json + dist)로 바꾼다. shared는 런타임 의존성이 없다(ADR-0007)
RUN rm -rf /out/node_modules/@caddy-haru/shared \
 && mkdir -p /out/node_modules/@caddy-haru/shared \
 && cp -r packages/shared/package.json packages/shared/dist /out/node_modules/@caddy-haru/shared/

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /out .
# 이미지 안에서 workspace 패키지를 찾을 수 있는지 빌드 때 확인한다 — 못 찾으면 배포 전에 빌드가 실패한다
RUN node -e "require('@caddy-haru/shared')"
USER node
EXPOSE 3000
# 시작할 때 DB 연결·마이그레이션을 하지 않는다 (CLAUDE.md §7)
CMD ["node", "dist/main.js"]
