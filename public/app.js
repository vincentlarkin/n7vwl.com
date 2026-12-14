import { STATIONS, observation, temperature, windText, isStale } from './weather.js';
import { SWPC_ENDPOINTS, parseFlux, parseKp, parseScales, sfiLabel, kpLabel, aLabel, bandConditions, isSolarStale } from './solar.js';

const local = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const utc = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const observedTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const solarTimeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

function tick() {
  const now = new Date();
  document.querySelector('#local-clock').textContent = local.format(now);
  document.querySelector('#utc-clock').textContent = utc.format(now) + ' Z';
}
tick();
setInterval(tick, 1000);

let unit = 'F';
let busy = false;
try { unit = localStorage.getItem('n7vwl-unit') === 'C' ? 'C' : 'F'; } catch {}

const readings = new Map();
const errors = new Set();
const solar = { flux: null, kp: null, scales: null, errors: 0 };

function renderWeather() {
  document.querySelector('#units').textContent = unit === 'F' ? '°F / °C' : '°C / °F';
  document.querySelector('#units').setAttribute('aria-label', `Switch weather to ${unit === 'F' ? 'Celsius' : 'Fahrenheit'}`);
  for (const station of STATIONS) {
    const card = document.querySelector(`[data-station="${station}"]`);
    const o = readings.get(station);
    if (!o) {
      card.querySelector('.weather-temp').textContent = '—';
      card.querySelector('.weather-desc').textContent = errors.has(station) ? 'Observation temporarily unavailable' : 'Loading latest observation…';
      card.querySelector('.weather-time').textContent = `NWS · ${station} · ${errors.has(station) ? 'Try refresh or visit weather.gov' : 'Awaiting observation'}`;
      continue;
    }
    const stale = isStale(o);
    card.classList.toggle('stale', stale || errors.has(station));
    const temp = card.querySelector('.weather-temp');
    temp.textContent = temperature(o.c, unit);
    const suffix = document.createElement('span');
    suffix.textContent = '°' + unit;
    temp.append(suffix);
    card.querySelector('.weather-desc').textContent = o.description;
    const details = card.querySelectorAll('.weather-details b');
    details[0].textContent = windText(o, unit);
    details[1].textContent = o.humidity === null ? '—' : Math.round(o.humidity) + '%';
    card.querySelector('.weather-time').textContent = `NWS · ${station} · ${observedTime.format(new Date(o.timestamp))}${stale ? ' · Delayed observation' : ''}${errors.has(station) ? ' · Refresh unavailable' : ''}`;
  }
}

function setScaleChip(key, prefix, entry) {
  const el = document.querySelector(`[data-scale="${key}"]`);
  if (!el) return;
  el.classList.remove('is-warn', 'is-storm');
  if (!entry) {
    el.textContent = prefix + '—';
    return;
  }
  el.textContent = prefix + entry.level;
  if (entry.level >= 3) el.classList.add('is-storm');
  else if (entry.level >= 1) el.classList.add('is-warn');
}

function renderSolar() {
  const sfiVal = solar.flux ? solar.flux.sfi : null;
  const kpVal = solar.kp ? solar.kp.kp : null;
  const aVal = solar.kp ? solar.kp.a : null;
  const gScale = solar.scales ? solar.scales.g : null;
  const rScale = solar.scales ? solar.scales.r : null;
  const sScale = solar.scales ? solar.scales.s : null;

  document.querySelector('#solar-sfi').textContent = sfiVal === null ? '—' : String(sfiVal);
  document.querySelector('#solar-sfi-note').textContent = sfiVal === null ? '10.7 cm flux' : `${sfiLabel(sfiVal)} · 10.7 cm flux`;

  document.querySelector('#solar-kp').textContent = kpVal === null ? '—' : kpVal.toFixed(1).replace(/\.0$/, '');
  document.querySelector('#solar-kp-note').textContent = kpVal === null ? '3-hour index' : `${kpLabel(kpVal)} · 3-hour index`;

  document.querySelector('#solar-a').textContent = aVal === null ? '—' : String(aVal);
  document.querySelector('#solar-a-note').textContent = aVal === null ? 'Running index' : `${aLabel(aVal)} · planetary`;

  setScaleChip('g', 'G', gScale);
  setScaleChip('r', 'R', rScale);
  setScaleChip('s', 'S', sScale);

  const scaleNote = document.querySelector('#solar-scale-note');
  if (gScale && rScale && sScale) {
    const active = [];
    if (gScale.level > 0) active.push(`G${gScale.level} ${gScale.text}`);
    if (rScale.level > 0) active.push(`R${rScale.level} ${rScale.text}`);
    if (sScale.level > 0) active.push(`S${sScale.level} ${sScale.text}`);
    scaleNote.textContent = active.length ? active.join(' · ') : 'No geomagnetic or radio storms';
  } else {
    scaleNote.textContent = 'Geomagnetic · radio · radiation';
  }

  const bands = bandConditions({ sfi: sfiVal, kp: kpVal, rLevel: rScale ? rScale.level : 0 });
  const bandContainer = document.querySelector('#solar-bands');
  bandContainer.replaceChildren(
    ...bands.map(({ band, status }) => {
      const span = document.createElement('span');
      span.className = 'band-item';
      const b = document.createElement('b');
      b.textContent = band;
      const em = document.createElement('em');
      em.className = 'band-state' + (status === 'Good' ? ' is-good' : status === 'Fair' ? ' is-fair' : status === 'Poor' ? ' is-poor' : '');
      em.textContent = status;
      span.append(b, ' ', em);
      return span;
    }),
  );

  const stamps = [solar.kp?.timestamp, solar.flux?.timestamp, solar.scales?.timestamp].filter(Boolean).sort();
  const latest = stamps[stamps.length - 1] || null;
  const stale = latest ? isSolarStale(latest) : false;
  const stateEl = document.querySelector('#solar-state');
  const timeEl = document.querySelector('#solar-time');

  if (!latest && solar.errors === 3) {
    stateEl.textContent = 'NOAA SWPC unavailable';
    timeEl.textContent = 'NOAA SWPC · try refresh or visit swpc.noaa.gov';
  } else if (!latest) {
    stateEl.textContent = 'Fetching NOAA indices';
    timeEl.textContent = 'NOAA SWPC · awaiting solar indices';
  } else {
    stateEl.textContent = solar.errors ? 'Partial NOAA indices' : stale ? 'Solar indices delayed' : 'Latest NOAA SWPC indices';
    timeEl.textContent = `NOAA SWPC · ${solarTimeFmt.format(new Date(latest))} UTC${stale ? ' · delayed' : ''}`;
  }
}

async function fetchJson(url, headers = {}) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function refresh() {
  if (busy) return;
  busy = true;
  errors.clear();
  solar.errors = 0;

  const button = document.querySelector('#refresh');
  const status = document.querySelector('#weather-state');
  const solarStatus = document.querySelector('#solar-state');
  button.disabled = true;
  status.textContent = 'Updating observations';
  solarStatus.textContent = 'Updating NOAA indices';

  const weatherJobs = STATIONS.map(async (station) => {
    try {
      const data = await fetchJson(`https://api.weather.gov/stations/${station}/observations/latest`, { Accept: 'application/geo+json' });
      readings.set(station, observation(data, station));
    } catch {
      errors.add(station);
    }
  });

  const solarJobs = [
    fetchJson(SWPC_ENDPOINTS.flux)
      .then((d) => { solar.flux = parseFlux(d); })
      .catch(() => { solar.errors += 1; }),
    fetchJson(SWPC_ENDPOINTS.kp)
      .then((d) => { solar.kp = parseKp(d); })
      .catch(() => { solar.errors += 1; }),
    fetchJson(SWPC_ENDPOINTS.scales)
      .then((d) => { solar.scales = parseScales(d); })
      .catch(() => { solar.errors += 1; }),
  ];

  await Promise.all([...weatherJobs, ...solarJobs]);

  renderWeather();
  renderSolar();
  status.textContent =
    errors.size === 3
      ? 'Weather connection unavailable'
      : errors.size
        ? 'Some observations unavailable'
        : [...readings.values()].some((o) => isStale(o))
          ? 'Some observations delayed'
          : 'Latest NWS observations';
  button.disabled = false;
  busy = false;
}

document.querySelector('#units').addEventListener('click', () => {
  unit = unit === 'F' ? 'C' : 'F';
  try { localStorage.setItem('n7vwl-unit', unit); } catch {}
  renderWeather();
});
document.querySelector('#refresh').addEventListener('click', refresh);

renderWeather();
renderSolar();
refresh();
setInterval(() => {
  if (!document.hidden) refresh();
  else { renderWeather(); renderSolar(); }
}, 600000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { tick(); renderWeather(); renderSolar(); }
});
