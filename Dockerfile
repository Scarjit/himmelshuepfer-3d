# Himmelshüpfer 3D: Node liefert die Spieldateien aus und betreibt die Online-Arena (Port 8080, ohne root)
FROM node:22-alpine
ENV NODE_ENV=production STATIC_DIR=/app/public HIGHSCORE_FILE=/data/highscores.txt
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server/server.js ./
COPY index.html manifest.webmanifest ./public/
COPY icons/ ./public/icons/
COPY lib/ ./public/lib/
RUN mkdir /data && chown 1000:1000 /data
VOLUME /data
USER 1000:1000
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
CMD ["node", "server.js"]
