FROM mcr.microsoft.com/playwright:v1.59.1-jammy

RUN apt-get update \
    && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends tini \
    && rm -rf /var/lib/apt/lists/*

# L'interface lance les tests via npx : npm doit rester disponible et a jour.
RUN npm install --global npm@11.21.3 --ignore-scripts \
    && npm cache clean --force

WORKDIR /app/e2e-tests

COPY e2e-tests/package*.json ./
# Playwright est une devDependency utilisee a l'execution.
RUN npm ci --include=dev --ignore-scripts \
    && npm cache clean --force
COPY e2e-tests/ .

ENV PORT=4000
EXPOSE 4000

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "test-runner-ui/start-all.js"]
