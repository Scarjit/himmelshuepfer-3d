# Himmelshüpfer 3D – statische Dateien, ausgeliefert von nginx (läuft ohne root auf Port 8080)
FROM nginxinc/nginx-unprivileged:1.27-alpine

COPY --chown=nginx:nginx index.html /usr/share/nginx/html/index.html
COPY --chown=nginx:nginx lib/ /usr/share/nginx/html/lib/

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
