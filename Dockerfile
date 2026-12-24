FROM node:22-alpine
WORKDIR /app

# Copy frontend assets and backend server
COPY index.html admin.html styles.css admin.css config.js app.js admin.js ./
COPY assets ./assets
COPY server ./server

WORKDIR /app/server
RUN npm ci --omit=dev

ENV PORT=3000
ENV DATA_FILE=/app/server/data/nova-db.json
EXPOSE 3000

CMD ["node", "server.js"]
