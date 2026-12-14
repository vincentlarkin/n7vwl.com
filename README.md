# N7VWL amateur radio station

Source for [n7vwl.com](https://n7vwl.com), a personal site about Vincent Larkin's amateur radio station in Northwest Louisiana. The page displays station information and fetches National Weather Service observations for KSHV, KDAL, and KLIT; the temperature-unit preference is stored in the browser.

## Run locally

- `npm test` — run the weather utility tests.
- `npm run serve` — start the local preview server at `http://127.0.0.1:4177`.

## Files

- `public/` — site pages, styles, scripts, fonts, and images.
- `server.js` — local static-file server.
- `tests/weather.test.js` — tests for observations, unit conversion, and stale data.
- `deploy/` — TrueNAS deployment script and nginx example configuration.
