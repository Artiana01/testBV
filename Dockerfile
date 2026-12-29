FROM mcr.microsoft.com/playwright:v1.59.1-jammy

RUN apt-get update \
    && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends tini \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/e2e-tests

COPY e2e-tests/package*.json ./
# Playwright est une devDependency utilisee a l'execution.
RUN npm ci --include=dev --ignore-scripts \
    && npm cache clean --force \
    && rm -rf /usr/lib/node_modules/npm /usr/lib/node_modules/corepack /usr/bin/npm /usr/bin/npx /usr/bin/corepack
COPY e2e-tests/ .

ENV PORT=4000
EXPOSE 4000

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "test-runner-ui/start-all.js"]
