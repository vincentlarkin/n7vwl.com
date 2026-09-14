export const STATIONS = ['KSHV', 'KMLU', 'KAEX'];
export function numeric(value) { return typeof value === 'number' && Number.isFinite(value) ? value : null; }
export function observation(data, station) {
  const p = data?.properties;
  if (!p || !Number.isFinite(Date.parse(p.timestamp))) throw new Error('Invalid observation');
  return { station, timestamp:p.timestamp, description:typeof p.textDescription === 'string' ? p.textDescription : 'Conditions not reported', c:numeric(p.temperature?.value), humidity:numeric(p.relativeHumidity?.value), wind:numeric(p.windSpeed?.value), windUnit:p.windSpeed?.unitCode, direction:numeric(p.windDirection?.value) };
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
