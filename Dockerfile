# Himmelshüpfer 3D: Node liefert die Spieldateien aus und betreibt die Online-Arena (Port 8080, ohne root)
FROM node:26-alpine
ENV NODE_ENV=production STATIC_DIR=/app/public HIGHSCORE_FILE=/data/highscores.txt
WORKDIR /app
COPY server/package.json server/package-lock.json ./
# Aktuelle Sicherheitsupdates; npm und yarn braucht nur der Bau, im Image wären sie unnötige Angriffsfläche
RUN apk upgrade --no-cache && npm ci --omit=dev \
 && rm -rf /root/.npm /usr/local/lib/node_modules /opt/yarn-* /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg
COPY server/server.js ./
COPY index.html manifest.webmanifest ./public/
COPY icons/ ./public/icons/
COPY lib/ ./public/lib/
RUN mkdir /data && chown 1000:1000 /data
VOLUME /data
USER 1000:1000
EXPOSE 8080
# Das Image enthält nur noch Node und das Spiel; der Server läuft auch mit nur lesbarem Dateisystem (außer /data)
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
CMD ["node", "server.js"]
