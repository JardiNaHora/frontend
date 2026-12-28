FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Painel e API no mesmo endereço: o login precisa disso.
RUN REACT_APP_BACKEND_URL=http://localhost:3000 npm run build

FROM nginx:alpine
COPY local/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /usr/share/nginx/html
