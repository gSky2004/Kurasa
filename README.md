# Kurasa

GskyTech's ebook storefront and reader for independent Tanzanian publishers.

## Local foundation

Install Node.js 24 and npm. Use a local PostgreSQL instance or run `docker compose up -d --wait postgres`. The Compose database listens on loopback and uses development-only credentials.

From the repository root:

```powershell
Copy-Item server/.env.example server/.env
npm install
npm run build
npm start --workspace server
```

In a second terminal, run `npm run dev --workspace client` and open http://127.0.0.1:5173. The page reports readiness based on a real database query. The backend starts without DATABASE_URL, but readiness returns HTTP 503 in that case.

## Serve the built frontend and API together

After `npm run build`, set `CLIENT_DIST_DIR=../client/dist` in `server/.env` and run `npm start --workspace server`. Open http://127.0.0.1:3000. Express serves the built files and the API from the same origin. A deployment using separate hosts must forward /api to Express at the public frontend origin, or adopt a separately reviewed cross-origin configuration.

## Checks

```powershell
$env:DATABASE_URL = 'postgresql://kurasa_dev:kurasa_dev@127.0.0.1:5432/kurasa_dev'
npm test
npx playwright install chromium
npm run test:e2e
```

Run browser checks with ports 3000 and 5173 free. The Playwright configuration starts and stops both processes. Use only a development database for these commands. See [current progress](docs/PROGRESS.md).
