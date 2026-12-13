# CI and production smoke checks

The active GitHub Actions workflow is `.github/workflows/ci.yml`. It runs on pushes to `main` and on pull requests, and checks TypeScript, lint (six-warning limit), Vitest, and the production build. The `ci.yml` next to this README is a reference copy.

`npm run smoke` runs the read-only checks against the live app. It checks the app shell, sourced quotes and chart history, quote-only mode, news, movers, provider status, cron auth rejection, and public daily-feed reads. It never attempts a production database write. Verify write policies against the migration and a disposable database, not by attempting a write to production.
