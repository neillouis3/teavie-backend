FROM node:20-alpine
WORKDIR /app
COPY package.json server.mjs ./
ENV GATEWAY_PORT=4000
ENV GATEWAY_HOST=0.0.0.0
EXPOSE 4000
CMD ["node", "server.mjs"]
