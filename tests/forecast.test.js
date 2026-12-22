import test from 'node:test';
import assert from 'node:assert/strict';
import { codeKind, textKind, iconFromUrl, conditionIcon, tempTone, parseForecast, forecastNow, centralDateKey, observation } from '../public/weather.js';
import { iconSvg } from '../public/icons.js';

test('NWS icon URLs map to the most significant condition and day/night', () => {
  assert.deepEqual(iconFromUrl('https://api.weather.gov/icons/land/day/rain,40/tsra_sct,50?size=medium'), { kind: 'storm', night: false });
  assert.deepEqual(iconFromUrl('https://api.weather.gov/icons/land/night/few?size=medium'), { kind: 'clear', night: true });
  assert.deepEqual(iconFromUrl('https://api.weather.gov/icons/land/day/rain_showers,40/sct?size=medium'), { kind: 'rain', night: false });
  assert.equal(iconFromUrl('https://example.com/nothing.png'), null);
  assert.equal(iconFromUrl(null), null);
  assert.equal(codeKind('snow_fzra'), 'mix');
  assert.equal(codeKind('wind_bkn'), 'wind');
  assert.equal(codeKind('ovc'), 'cloudy');
  assert.equal(codeKind('bkn'), 'partly');
  assert.equal(codeKind('unknown_code'), null);
});

test('text descriptions are a fallback when no icon URL is present', () => {
  assert.equal(textKind('Light Drizzle and Fog/Mist'), 'rain');
  assert.equal(textKind('Thunderstorms and Rain'), 'storm');
  assert.equal(textKind('Freezing Rain'), 'mix');
  assert.equal(textKind('Light Snow'), 'snow');
  assert.equal(textKind('Mostly Cloudy'), 'partly');
  assert.equal(textKind('Overcast'), 'cloudy');
  assert.equal(textKind('Clear'), 'clear');
  assert.equal(textKind(''), null);
  assert.deepEqual(conditionIcon({ icon: null, text: 'Clear', isDaytime: false }), { kind: 'clear', night: true });
  const o = observation({ properties: { timestamp: '2026-12-22T14:56:00+00:00', icon: 'https://api.weather.gov/icons/land/day/rain?size=medium', textDescription: 'Light Drizzle' } }, 'KSHV');
  assert.deepEqual(conditionIcon({ icon: o.icon, text: o.description }), { kind: 'rain', night: false });
});

test('every condition kind renders an icon and unknown ones render nothing', () => {
  for (const kind of ['clear', 'partly', 'cloudy', 'rain', 'storm', 'snow', 'mix', 'fog', 'wind']) {
    for (const night of [false, true]) assert.match(iconSvg({ kind, night }), /^<svg [^>]*aria-hidden="true"/);
  }
  assert.equal(iconSvg(null), '');
  assert.equal(iconSvg({ kind: 'volcano' }), '');
});

test('temperature tones run from freezing to scorching', () => {
  assert.equal(tempTone(null), null);
  assert.equal(tempTone(-5), 'freezing');
  assert.equal(tempTone(5), 'cold');
  assert.equal(tempTone(15), 'mild');
  assert.equal(tempTone(25), 'warm');
  assert.equal(tempTone(30), 'hot');
  assert.equal(tempTone(38), 'scorching');
});

const periods = [
  { name: 'Today', startTime: '2026-12-22T08:00:00-06:00', isDaytime: true, temperature: 70, temperatureUnit: 'F', probabilityOfPrecipitation: { value: 50 }, shortForecast: 'Chance Showers And Thunderstorms', icon: 'https://api.weather.gov/icons/land/day/rain,40/tsra_sct,50?size=medium' },
  { name: 'Tonight', startTime: '2026-12-22T18:00:00-06:00', isDaytime: false, temperature: 52, temperatureUnit: 'F', probabilityOfPrecipitation: { value: 80 }, shortForecast: 'Showers And Thunderstorms', icon: 'https://api.weather.gov/icons/land/night/tsra_sct,80?size=medium' },
  { name: 'Wednesday', startTime: '2026-12-23T06:00:00-06:00', isDaytime: true, temperature: 58, temperatureUnit: 'F', probabilityOfPrecipitation: { value: 38 }, shortForecast: 'Chance Rain Showers then Mostly Sunny', icon: 'https://api.weather.gov/icons/land/day/rain_showers,40/sct?size=medium' },
  { name: 'Wednesday Night', startTime: '2026-12-23T18:00:00-06:00', isDaytime: false, temperature: 28, temperatureUnit: 'F', probabilityOfPrecipitation: { value: 0 }, shortForecast: 'Mostly Clear', icon: 'https://api.weather.gov/icons/land/night/few?size=medium' },
  { name: 'Thursday', startTime: '2026-12-24T06:00:00-06:00', isDaytime: true, temperature: 48, temperatureUnit: 'F', probabilityOfPrecipitation: { value: null }, shortForecast: 'Sunny', icon: 'https://api.weather.gov/icons/land/day/skc?size=medium' },
  { name: 'Thursday Night', startTime: '2026-12-24T18:00:00-06:00', isDaytime: false, temperature: 27, temperatureUnit: 'F', probabilityOfPrecipitation: { value: 0 }, shortForecast: 'Clear', icon: 'https://api.weather.gov/icons/land/night/skc?size=medium' },
  { name: 'Christmas Day', startTime: '2026-12-25T06:00:00-06:00', isDaytime: true, temperature: 58, temperatureUnit: 'F', probabilityOfPrecipitation: { value: 0 }, shortForecast: 'Sunny', icon: 'https://api.weather.gov/icons/land/day/few?size=medium' },
  { name: 'Friday Night', startTime: '2026-12-25T18:00:00-06:00', isDaytime: false, temperature: 40, temperatureUnit: 'F', probabilityOfPrecipitation: { value: 1 }, shortForecast: 'Mostly Clear', icon: 'https://api.weather.gov/icons/land/night/few?size=medium' },
];

test('forecast gives the next three days after today with high, low and rain chance', () => {
  const days = parseForecast({ properties: { periods } }, '2026-12-22', 3);
  assert.deepEqual(days.map((d) => d.day), ['WED', 'THU', 'FRI']);
  assert.equal(days[0].dayName, 'Wednesday');
  assert.equal(Math.round(days[0].hiC * 9 / 5 + 32), 58);
  assert.equal(Math.round(days[0].loC * 9 / 5 + 32), 28);
  assert.equal(days[0].pop, 38);
  assert.deepEqual(days[0].icon, { kind: 'rain', night: false });
  assert.equal(days[1].pop, 0);
  assert.deepEqual(days[2].icon, { kind: 'clear', night: false });

  // Starting at night ("Tonight" first) still skips today and pairs each day with its night low.
  const evening = parseForecast({ properties: { periods: periods.slice(1) } }, '2026-12-22', 2);
  assert.deepEqual(evening.map((d) => d.date), ['2026-12-23', '2026-12-24']);

  // Last day without a following night has no low.
  const short = parseForecast({ properties: { periods: periods.slice(0, 7) } }, '2026-12-22', 3);
  assert.equal(short[2].loC, null);

  assert.throws(() => parseForecast({ properties: {} }, '2026-12-22'));
  assert.deepEqual(forecastNow({ properties: { periods } }), { text: 'Chance Showers And Thunderstorms', icon: { kind: 'storm', night: false } });
  assert.equal(forecastNow({ properties: { periods: [] } }), null);
  assert.equal(observation({ properties: { timestamp: '2026-12-22T14:56:00+00:00', textDescription: '' } }, 'KSHV').description, null);
  assert.equal(centralDateKey(new Date('2026-12-23T03:00:00Z')), '2026-12-22');
});
