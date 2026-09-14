# N7VWL — Vincent Larkin's amateur radio station

A small, dependency-free website for https://n7vwl.com. Warm field-notebook styling, original SVG station illustration, local and UTC clocks, station equipment, and live Louisiana airport observations.

## Run

Requires Node.js 22 or newer for the development server and tests. Production serves only `public/` and needs no Node runtime.

```sh
node server.js
node --test tests/*.test.js
```

Open http://127.0.0.1:4177. Site content is in `public/index.html`; styles in `public/style.css`.

## Weather

The browser reads the National Weather Service API directly for KSHV (Shreveport), KMLU (Monroe), and KAEX (Alexandria). No API key or browser geolocation is needed. Refreshes every ten minutes while visible, with manual refresh, request timeouts, per-station failure handling, source timestamps, and a delayed label after two hours. Missing values stay missing. Temperature preference stays in localStorage. https://www.weather.gov/documentation/services-web-api

## Hosting

Only `public/` is served. Git metadata, deployment configuration and tests must stay outside the document root. NAS releases are retained for rollback. See `deploy/` for deployment scripts and nginx configuration.

## Email

Mail is hosted by Purelymail. MX, SPF, DKIM, DMARC and client discovery records are managed in Cloudflare DNS, with mail-related CNAMEs set to DNS only. No mail credentials belong in this repository.
