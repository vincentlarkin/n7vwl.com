import { STATIONS, FORECASTS, observation, temperature, windText, isStale, conditionIcon, tempTone, parseForecast, forecastNow, centralDateKey } from './weather.js?v=3';
import { SWPC_ENDPOINTS, parseFlux, parseKp, parseScales, sfiLabel, kpLabel, aLabel, bandConditions, isSolarStale, sfiTone, kpTone, aTone, scaleTone, bandTone, overallOutlook, meterPercent } from './solar.js?v=3';
import { iconSvg, DROP_SVG } from './icons.js?v=3';

const local = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const utc = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const observedTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const solarTimeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

const FORECAST_MAX_AGE = 60 * 60 * 1000;

function tick() {
  const now = new Date();
  document.querySelector('#local-clock').textContent = local.format(now);
  document.querySelector('#utc-clock').textContent = utc.format(now) + ' Z';
}
tick();
setInterval(tick, 1000);

let unit = 'F';
let busy = false;
let forecastFetchedAt = 0;
try { unit = localStorage.getItem('n7vwl-unit') === 'C' ? 'C' : 'F'; } catch {}

const readings = new Map();
const forecasts = new Map();
const errors = new Set();
const solar = { flux: null, kp: null, scales: null, errors: 0 };

function setTone(el, tone) {
  if (!el) return;
  if (tone) el.dataset.tone = tone;
  else delete el.dataset.tone;
}

function renderForecast(card, station) {
  const list = card.querySelector('.forecast');
  const days = forecasts.get(station)?.days;
  if (!days || !days.length) {
    list.hidden = true;
    list.replaceChildren();
    return;
  }
  list.hidden = false;
  list.replaceChildren(
    ...days.map((d) => {
      const li = document.createElement('li');
      li.className = 'fc-day';
      li.title = d.text;
      const hi = temperature(d.hiC, unit);
      const lo = temperature(d.loC, unit);
      const sr = document.createElement('span');
      sr.className = 'sr-only';
      sr.textContent = `${d.dayName}: ${d.text || 'forecast'}, high ${hi}°, low ${lo}°${d.pop >= 20 ? `, ${d.pop}% chance of precipitation` : ''}.`;

      const name = document.createElement('span');
      name.className = 'fc-name';
      name.textContent = d.day;
      const icon = document.createElement('span');
      icon.className = 'fc-icon';
      icon.innerHTML = iconSvg(d.icon, 28);
      const temps = document.createElement('span');
      temps.className = 'fc-temps';
      const hiEl = document.createElement('b');
      hiEl.textContent = hi + '°';
      setTone(hiEl, tempTone(d.hiC));
      const loEl = document.createElement('i');
      loEl.textContent = lo + '°';
      temps.append(hiEl, loEl);
      const pop = document.createElement('span');
      pop.className = 'fc-pop';
      if (d.pop >= 20) {
        pop.innerHTML = DROP_SVG;
        pop.append(`${d.pop}%`);
      }
      for (const el of [name, icon, temps, pop]) el.setAttribute('aria-hidden', 'true');
      li.append(sr, name, icon, temps, pop);
      return li;
    }),
  );
}

function renderWeather() {
  document.querySelector('#units').textContent = unit === 'F' ? '°F / °C' : '°C / °F';
  document.querySelector('#units').setAttribute('aria-label', `Switch weather to ${unit === 'F' ? 'Celsius' : 'Fahrenheit'}`);
  for (const station of STATIONS) {
    const card = document.querySelector(`[data-station="${station}"]`);
    const o = readings.get(station);
    renderForecast(card, station);
    if (!o) {
      card.querySelector('.weather-temp').textContent = '—';
      card.querySelector('.weather-icon').replaceChildren();
      setTone(card, null);
      card.querySelector('.weather-desc').textContent = errors.has(station) ? 'Observation temporarily unavailable' : 'Loading latest observation…';
      card.querySelector('.weather-time').textContent = `NWS · ${station} · ${errors.has(station) ? 'Try refresh or visit weather.gov' : 'Awaiting observation'}`;
      continue;
    }
    const stale = isStale(o);
    card.classList.toggle('stale', stale || errors.has(station));
    setTone(card, tempTone(o.c));
    // Some NWS observations arrive with no sky/weather report; fall back to the current forecast period.
    const now = !o.icon && !o.description ? forecasts.get(station)?.now : null;
    card.querySelector('.weather-icon').innerHTML = iconSvg(now ? now.icon : conditionIcon({ icon: o.icon, text: o.description }), 46);
    const temp = card.querySelector('.weather-temp');
    temp.textContent = temperature(o.c, unit);
    const suffix = document.createElement('span');
    suffix.textContent = '°' + unit;
    temp.append(suffix);
    card.querySelector('.weather-desc').textContent = o.description || (now ? `Forecast: ${now.text}` : 'Conditions not reported');
    const details = card.querySelectorAll('.weather-details b');
    details[0].textContent = windText(o, unit);
    details[1].textContent = o.humidity === null ? '—' : Math.round(o.humidity) + '%';
    card.querySelector('.weather-time').textContent = `NWS · ${station} · ${observedTime.format(new Date(o.timestamp))}${stale ? ' · Delayed observation' : ''}${errors.has(station) ? ' · Refresh unavailable' : ''}`;
  }
}

function setScaleChip(key, prefix, entry) {
  const el = document.querySelector(`[data-scale="${key}"]`);
  if (!el) return;
  el.textContent = prefix + (entry ? entry.level : '—');
  setTone(el, entry ? scaleTone(entry.level) : null);
}

function setWord(id, label, tone) {
  const el = document.querySelector(id);
  el.textContent = label && label !== '—' ? label : '';
  setTone(el, tone);
}

function renderSolar() {
  const sfiVal = solar.flux ? solar.flux.sfi : null;
  const kpVal = solar.kp ? solar.kp.kp : null;
  const aVal = solar.kp ? solar.kp.a : null;
  const gScale = solar.scales ? solar.scales.g : null;
  const rScale = solar.scales ? solar.scales.r : null;
  const sScale = solar.scales ? solar.scales.s : null;

  document.querySelector('#solar-sfi').textContent = sfiVal === null ? '—' : String(sfiVal);
  setTone(document.querySelector('#cell-sfi'), sfiTone(sfiVal));
  setWord('#solar-sfi-word', sfiVal === null ? null : sfiLabel(sfiVal), sfiTone(sfiVal));
  document.querySelector('#meter-sfi').style.width = meterPercent(sfiVal, 60, 220) + '%';

  document.querySelector('#solar-kp').textContent = kpVal === null ? '—' : kpVal.toFixed(1).replace(/\.0$/, '');
  setTone(document.querySelector('#cell-kp'), kpTone(kpVal));
  setWord('#solar-kp-word', kpVal === null ? null : kpLabel(kpVal), kpTone(kpVal));
  const lit = kpVal === null ? 0 : Math.round(kpVal);
  document.querySelectorAll('#meter-kp i').forEach((seg, i) => {
    seg.classList.toggle('on', i < lit);
    seg.dataset.tone = kpTone(i + 1);
  });

  document.querySelector('#solar-a').textContent = aVal === null ? '—' : String(aVal);
  setTone(document.querySelector('#cell-a'), aTone(aVal));
  setWord('#solar-a-word', aVal === null ? null : aLabel(aVal), aTone(aVal));
  document.querySelector('#meter-a').style.width = meterPercent(aVal, 0, 50) + '%';

  setScaleChip('g', 'G', gScale);
  setScaleChip('r', 'R', rScale);
  setScaleChip('s', 'S', sScale);

  const scaleNote = document.querySelector('#solar-scale-note');
  if (gScale && rScale && sScale) {
    const active = [];
    if (gScale.level > 0) active.push(`G${gScale.level} ${gScale.text}`);
    if (rScale.level > 0) active.push(`R${rScale.level} ${rScale.text}`);
    if (sScale.level > 0) active.push(`S${sScale.level} ${sScale.text}`);
    scaleNote.textContent = active.length ? active.join(' · ') : 'No storms or blackouts';
    setTone(document.querySelector('#cell-scales'), scaleTone(Math.max(gScale.level, rScale.level, sScale.level)));
  } else {
    scaleNote.textContent = 'Geomagnetic · radio · radiation';
    setTone(document.querySelector('#cell-scales'), null);
  }

  const bands = bandConditions({ sfi: sfiVal, kp: kpVal, rLevel: rScale ? rScale.level : 0 });
  document.querySelector('#solar-bands').replaceChildren(
    ...bands.map(({ band, status }) => {
      const span = document.createElement('span');
      span.className = 'band-item';
      setTone(span, bandTone(status));
      const b = document.createElement('b');
      b.textContent = band;
      const em = document.createElement('em');
      em.className = 'band-state';
      em.textContent = status;
      span.append(b, ' ', em);
      return span;
    }),
  );

  const verdict = overallOutlook(bands);
  document.querySelector('#solar-verdict-text').textContent = verdict || '—';
  setTone(document.querySelector('#solar-verdict'), bandTone(verdict));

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

async function refresh(force = false) {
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

  const geo = { Accept: 'application/geo+json' };
  const weatherJobs = STATIONS.map(async (station) => {
    try {
      const data = await fetchJson(`https://api.weather.gov/stations/${station}/observations/latest`, geo);
      readings.set(station, observation(data, station));
    } catch {
      errors.add(station);
    }
  });

  // Forecasts change slowly (NWS caches them for an hour), so fetch at most hourly unless the visitor presses refresh.
  const forecastJobs = [];
  if (force || Date.now() - forecastFetchedAt > FORECAST_MAX_AGE) {
    forecastFetchedAt = Date.now();
    const today = centralDateKey();
    for (const station of STATIONS) {
      forecastJobs.push(
        fetchJson(FORECASTS[station], geo)
          .then((d) => { forecasts.set(station, { days: parseForecast(d, today, 3), now: forecastNow(d) }); })
          .catch(() => {}), // keep the last good forecast; the card hides the row if there never was one
      );
    }
  }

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

  await Promise.all([...weatherJobs, ...forecastJobs, ...solarJobs]);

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
document.querySelector('#refresh').addEventListener('click', () => refresh(true));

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
