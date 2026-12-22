# N7VWL amateur radio station

Source for [n7vwl.com](https://n7vwl.com), a personal site for Vincent Larkin's amateur radio station in Northwest Louisiana (grid EM32). The page displays station equipment and shortwave receivers, live National Weather Service observations and 3-day forecasts for KSHV, KDAL, and KLIT, and live NOAA SWPC solar flux (`SFI`), planetary `Kp`/`A` indices, `G`/`R`/`S` scales, and a band outlook, each colour-coded good / fair / poor.

## Run locally

- `npm test` — run weather, forecast, and solar propagation unit tests.
- `npm run serve` — start the local preview server at `http://127.0.0.1:4177`.

## Files

- `public/` — site pages, styles, scripts (`app.js`, `weather.js`, `solar.js`, `icons.js`), fonts, and images (`og.png`).
- `server.js` — local static-file server.
- `tests/` — unit tests for NWS observations (`weather.test.js`), NWS forecasts and weather icons (`forecast.test.js`), and NOAA SWPC solar parsers (`solar.test.js`).
- `deploy/` — TrueNAS deployment script and nginx configuration.
