FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY assets ./assets
COPY shared ./shared
COPY server ./server
EXPOSE 3847
ENV PORT=3847
CMD ["node", "server/server.js"]
