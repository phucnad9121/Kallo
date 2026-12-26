FROM node:22-alpine AS builder
WORKDIR /src

COPY dashboard/package.json dashboard/package-lock.json ./dashboard/
RUN cd dashboard && npm ci

COPY shared ./shared
COPY sdk/src ./sdk/src
COPY sdk/vite.config.ts ./sdk/
COPY ai-widget/src ./ai-widget/src
COPY ai-widget/vite.config.ts ./ai-widget/
COPY dashboard ./dashboard
RUN ln -s /src/dashboard/node_modules /src/sdk/node_modules && ln -s /src/dashboard/node_modules /src/ai-widget/node_modules

WORKDIR /src/dashboard
# Địa chỉ API/WebSocket gắn vào bundle lúc build (docker-compose.yml truyền từ .env).
ARG VITE_API_BASE
ARG VITE_WS_BASE
ENV VITE_API_BASE=$VITE_API_BASE VITE_WS_BASE=$VITE_WS_BASE
RUN npm run build
# SDK nhúng cho hệ thống ngoài (CRM): 1 file IIFE, dùng chung node_modules của dashboard.
RUN cd /src/sdk && /src/dashboard/node_modules/.bin/vite build --outDir /src/sdk-dist
RUN cd /src/ai-widget && /src/dashboard/node_modules/.bin/vite build --outDir /src/ai-widget-dist

FROM nginx:1.27-alpine
COPY --from=builder /src/dashboard/dist /usr/share/nginx/html
COPY --from=builder /src/sdk-dist/voice-sdk.iife.js /usr/share/nginx/html/sdk/voice-sdk.iife.js
COPY --from=builder /src/ai-widget-dist/kallo-insight.iife.js /usr/share/nginx/html/sdk/kallo-insight.iife.js
COPY dashboard/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
