export const STATIONS = ['KSHV', 'KDAL', 'KLIT'];

/** NWS gridpoint forecast URLs for each observation station (fixed, so no /points lookup per visit). */
export const FORECASTS = {
  KSHV: 'https://api.weather.gov/gridpoints/SHV/71,65/forecast',
  KDAL: 'https://api.weather.gov/gridpoints/FWD/87,107/forecast',
  KLIT: 'https://api.weather.gov/gridpoints/LZK/84,72/forecast',
};

export function numeric(value) { return typeof value === 'number' && Number.isFinite(value) ? value : null; }
export function observation(data, station) {
  const p = data?.properties;
  if (!p || !Number.isFinite(Date.parse(p.timestamp))) throw new Error('Invalid observation');
  return { station, timestamp:p.timestamp, description:typeof p.textDescription === 'string' && p.textDescription.trim() ? p.textDescription.trim() : null, icon:typeof p.icon === 'string' ? p.icon : null, c:numeric(p.temperature?.value), humidity:numeric(p.relativeHumidity?.value), wind:numeric(p.windSpeed?.value), windUnit:p.windSpeed?.unitCode, direction:numeric(p.windDirection?.value) };
}
export function temperature(c, unit) { return numeric(c) === null ? '—' : String(Math.round(unit === 'F' ? c * 9/5 + 32 : c)); }
export function windText(o, unit) {
  if (numeric(o.wind) === null) return '—';
  const factors = {'wmoUnit:km_h-1':1,'wmoUnit:m_s-1':3.6,'wmoUnit:kt':1.852};
  if (!(o.windUnit in factors)) return '—';
  const kph = o.wind * factors[o.windUnit];
  if (kph === 0) return 'Calm';
  const direction = numeric(o.direction) === null ? '' : ['N','NE','E','SE','S','SW','W','NW'][Math.round(o.direction/45)%8] + ' ';
  return direction + Math.round(unit === 'F' ? kph / 1.609344 : kph) + (unit === 'F' ? ' mph' : ' km/h');
}
export function isStale(o, now = Date.now()) { return now - Date.parse(o.timestamp) > 2*60*60*1000 || Date.parse(o.timestamp) > now + 10*60*1000; }

/** Condition kinds, least to most significant. When an NWS icon lists several, the most significant wins. */
const KIND_RANK = ['clear', 'partly', 'cloudy', 'wind', 'fog', 'rain', 'snow', 'mix', 'storm'];

/** Map an NWS icon code (skc, bkn, tsra_sct, rain_fzra…) to a condition kind. */
export function codeKind(code) {
  if (typeof code !== 'string' || !code) return null;
  if (/^(tsra|tornado|hurricane|tropical)/.test(code)) return 'storm';
  if (/fzra|sleet|^rain_snow/.test(code)) return 'mix';
  if (/snow|blizzard/.test(code)) return 'snow';
  if (/^rain/.test(code)) return 'rain';
  if (/^(fog|haze|smoke|dust)/.test(code)) return 'fog';
  if (/^wind/.test(code)) return 'wind';
  if (code === 'ovc') return 'cloudy';
  if (code === 'sct' || code === 'bkn') return 'partly';
  if (code === 'skc' || code === 'few' || code === 'hot' || code === 'cold') return 'clear';
  return null;
}

/** Fallback when no icon URL is present: classify the NWS text description. */
export function textKind(text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  const t = text.toLowerCase();
  if (/thunder|t-storm|tstorm|tornado|hurricane|tropical storm/.test(t)) return 'storm';
  if (/sleet|freezing|ice pellets|wintry mix|rain and snow|snow and rain/.test(t)) return 'mix';
  if (/snow|flurr|blizzard/.test(t)) return 'snow';
  if (/rain|shower|drizzle/.test(t)) return 'rain';
  if (/fog|mist|haze|smoke|dust/.test(t)) return 'fog';
  if (/wind|breez|blustery|gust/.test(t)) return 'wind';
  if (/mostly clear|^clear|^sunny|^fair/.test(t)) return 'clear';
  if (/partly|mostly sunny|mostly cloudy|few clouds|scattered|broken/.test(t)) return 'partly';
  if (/overcast|cloudy/.test(t)) return 'cloudy';
  if (/clear|sunny|fair/.test(t)) return 'clear';
  return null;
}

/** Parse https://api.weather.gov/icons/land/day/rain,40/tsra_sct,50?size=medium → { kind, night }. */
export function iconFromUrl(url) {
  if (typeof url !== 'string') return null;
  const m = url.match(/\/icons\/land\/(day|night)\/([^?#]+)/);
  if (!m) return null;
  let best = null;
  for (const segment of m[2].split('/')) {
    const kind = codeKind(segment.split(',')[0]);
    if (kind && (best === null || KIND_RANK.indexOf(kind) > KIND_RANK.indexOf(best))) best = kind;
  }
  return best ? { kind: best, night: m[1] === 'night' } : null;
}

export function conditionIcon({ icon, text, isDaytime } = {}) {
  const fromUrl = iconFromUrl(icon);
  if (fromUrl) return fromUrl;
  const kind = textKind(text);
  return kind ? { kind, night: isDaytime === false } : null;
}

/** Colour band for a Celsius temperature. */
export function tempTone(c) {
  if (numeric(c) === null) return null;
  if (c <= 0) return 'freezing';
  if (c <= 10) return 'cold';
  if (c <= 20) return 'mild';
  if (c <= 27) return 'warm';
  if (c <= 32) return 'hot';
  return 'scorching';
}

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function toCelsius(value, unit) {
  if (value && typeof value === 'object') {
    const v = numeric(value.value);
    if (v === null) return null;
    return /degF/.test(value.unitCode || '') ? (v - 32) * 5 / 9 : v;
  }
  const v = numeric(value);
  if (v === null) return null;
  return unit === 'C' ? v : (v - 32) * 5 / 9;
}

function precip(period) { return numeric(period?.probabilityOfPrecipitation?.value); }

/** Today's date (YYYY-MM-DD) in US Central time, where all three stations are. */
export function centralDateKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** The forecast period covering now (first period), used when an observation reports no conditions. */
export function forecastNow(data) {
  const p = data?.properties?.periods?.[0];
  if (!p || typeof p.shortForecast !== 'string' || !p.shortForecast) return null;
  return { text: p.shortForecast, icon: conditionIcon({ icon: p.icon, text: p.shortForecast, isDaytime: p.isDaytime }) };
}

/** Next `days` calendar days after `todayKey` from an NWS /forecast response: day name, high, low, rain chance, icon. */
export function parseForecast(data, todayKey, days = 3) {
  const periods = data?.properties?.periods;
  if (!Array.isArray(periods) || !periods.length) throw new Error('Invalid forecast');
  const out = [];
  for (let i = 0; i < periods.length && out.length < days; i += 1) {
    const p = periods[i];
    if (!p || p.isDaytime !== true) continue;
    const date = typeof p.startTime === 'string' ? p.startTime.slice(0, 10) : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date <= todayKey) continue;
    const next = periods[i + 1];
    const night = next && next.isDaytime === false ? next : null;
    const chances = [precip(p), precip(night)].filter((v) => v !== null);
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    out.push({
      date,
      day: WEEKDAYS[weekday],
      dayName: WEEKDAY_NAMES[weekday],
      hiC: toCelsius(p.temperature, p.temperatureUnit),
      loC: night ? toCelsius(night.temperature, night.temperatureUnit) : null,
      pop: chances.length ? Math.max(...chances) : null,
      icon: conditionIcon({ icon: p.icon, text: p.shortForecast, isDaytime: true }),
      text: typeof p.shortForecast === 'string' ? p.shortForecast : '',
    });
  }
  return out;
}
