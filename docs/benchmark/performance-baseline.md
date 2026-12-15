# InvestED performance baseline

This is a test-only protocol. It does not change product behavior or set a production latency target.

## 1. Fixture gate (CI and local)

```sh
npm ci
npx vitest run src/lib/benchmark/performanceFixtures.test.ts
```

The existing CI test run discovers this file automatically. It runs each fixed prompt seven times using the existing frozen Apple, Microsoft and Nvidia SEC fixtures. It times parsing and calculation or fixture-backed loading, not DOM, network, or production. It reports individual samples and medians; the first sample can include warm-up. The executable gates are the established figures/citations and exactly 0, 1 and 3 fixture requests for calculator, one-company earnings and three-company comparison. Any unexpected global fetch fails the test. Do not edit the established fixture or expected value to make a regression pass.

There is no hard wall-clock CI threshold. Scheduler noise and runner hardware can dominate sub-millisecond operations. Compare on the same runner class and Node version. If a slowdown repeats, profile before setting a budget; do not equate the fixture count with production upstream HTTP traffic.

## 2. Browser fixture replay (optional, not a CI provider call)

```sh
npm run build
node scripts/perf-fixtures-browser.mjs > browser-fixtures.jsonl
```

Use Node 22 and local Chrome, with `CHROME_BIN` if not on PATH. `PERF_RUNS` is an integer from 1 to 10, default 5. In a disposable Linux container that cannot run Chrome's own sandbox, `CHROME_NO_SANDBOX=1` opts out; do not use it for browsing or on a normal desktop. The script does not download browser dependencies. It starts a temporary loopback-only server for `dist` and frozen SEC files, opens a fresh guest browser profile, disables the browser HTTP cache, and blocks external app requests at the browser boundary. All five prompt answers and the exact eight fixture calls per trial are checked. The numeric `blockedExternalAttempts` field counts denied requests; those requests are not sent to their destination.

The JSONL header records browser and Node versions, viewport, cache mode, sample count and measurement protocol. Each trial records:

- Navigation: first response byte, DOMContentLoaded end, and the first committed guest composer, all relative to the start of the page navigation.
- Reply: browser submit to the completed response DOM commit, excluding navigation and tooling latency. It does not measure the next paint, speech, or a human's typing time. First and repeat prompts are labeled separately.

Record OS, hardware and commit beside results. Keep every sample, including the first and any slow samples. Compare medians and observed ranges for like-for-like runs. This is one local desktop browser, with no provider, edge network, rate limit, or backend cold start. It is not a proxy for public end-to-end latency or a percentile promise.

## 3. Separately labeled hosted measurements

If a release calls for a live smoke, use a guest browser, public nonprivate inputs and ordinary request volume. Verify each target commit and origin. Pair the same prompts and viewport, interleave releases when possible, and record whether the browser cache was disabled, along with the number of trials and origin. Never flush provider or CDN caches or drive live endpoints in CI. Track navigation and submit-to-complete separately, and do not combine these samples with fixture-only results. Ranges and single outliers are descriptive; a three- or five-run sample does not establish a p95 or a code-caused latency change. Preserve the original capture even if its assertion or label is later corrected.
