FROM node:22-alpine AS builder
WORKDIR /src

COPY dashboard/package.json dashboard/package-lock.json ./dashboard/
RUN cd dashboard && npm ci

COPY shared ./shared
COPY sdk/src ./sdk/src
COPY dashboard ./dashboard
RUN ln -s /src/dashboard/node_modules /src/sdk/node_modules

WORKDIR /src/dashboard
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=builder /src/dashboard/dist /usr/share/nginx/html
COPY dashboard/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
