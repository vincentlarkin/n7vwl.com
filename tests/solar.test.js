import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFlux, parseKp, parseScales, sfiLabel, kpLabel, aLabel, bandConditions, isSolarStale } from '../public/solar.js';

test('parses 10.7cm solar flux in array and object formats', () => {
  const fromArray = parseFlux([{ flux: 105.4, time_tag: '2026-12-13T20:00:00' }]);
  assert.equal(fromArray.sfi, 105);
  assert.equal(fromArray.timestamp, '2026-12-13T20:00:00.000Z');

  const fromObj = parseFlux({ Flux: '162', TimeStamp: '2026-12-13 20:00:00' });
  assert.equal(fromObj.sfi, 162);
  assert.equal(sfiLabel(162), 'High');
  assert.equal(sfiLabel(105), 'Moderate');
  assert.equal(sfiLabel(75), 'Low');

  assert.throws(() => parseFlux([]));
});

test('parses planetary Kp and A-index in both object and legacy array formats', () => {
  const modern = parseKp([
    { time_tag: '2026-12-13T21:00:00', Kp: 2.0, a_running: 7 },
    { time_tag: '2026-12-14T00:00:00', Kp: 2.67, a_running: 12 },
  ]);
  assert.equal(modern.kp, 2.7);
  assert.equal(modern.a, 12);
  assert.equal(kpLabel(modern.kp), 'Quiet');
  assert.equal(aLabel(modern.a), 'Unsettled');

  const legacy = parseKp([
    ['time_tag', 'Kp', 'a_running', 'station_count'],
    ['2026-12-14 00:00:00.000', '5.33', '56', '8'],
  ]);
  assert.equal(legacy.kp, 5.3);
  assert.equal(legacy.a, 56);
  assert.equal(kpLabel(legacy.kp), 'Storm');
  assert.equal(aLabel(legacy.a), 'Storm');
});

test('parses NOAA G/R/S scales and computes HF band outlook', () => {
  const scales = parseScales({
    0: {
      DateStamp: '2026-12-14',
      TimeStamp: '04:42:00',
      G: { Scale: '0', Text: 'none' },
      R: { Scale: '0', Text: 'none' },
      S: { Scale: '0', Text: 'none' },
    },
  });
  assert.equal(scales.g.level, 0);
  assert.equal(scales.r.level, 0);
  assert.equal(scales.timestamp, '2026-12-14T04:42:00.000Z');

  const quietModerate = bandConditions({ sfi: 105, kp: 2.7, rLevel: 0 });
  assert.deepEqual(
    quietModerate.map((b) => b.status),
    ['Good', 'Good', 'Fair', 'Fair'],
  );

  const highSolar = bandConditions({ sfi: 170, kp: 1.7, rLevel: 0 });
  assert.deepEqual(
    highSolar.map((b) => b.status),
    ['Good', 'Good', 'Good', 'Good'],
  );

  const geoStorm = bandConditions({ sfi: 160, kp: 6.0, rLevel: 0 });
  assert.deepEqual(
    geoStorm.map((b) => b.status),
    ['Poor', 'Fair', 'Poor', 'Poor'],
  );

  const blackout = bandConditions({ sfi: 180, kp: 2.0, rLevel: 3 });
  assert.deepEqual(
    blackout.map((b) => b.status),
    ['Poor', 'Poor', 'Poor', 'Poor'],
  );

  assert.equal(isSolarStale('2026-12-13T20:00:00.000Z', Date.parse('2026-12-14T02:00:00Z')), false);
  assert.equal(isSolarStale('2026-12-13T00:00:00.000Z', Date.parse('2026-12-14T02:00:00Z')), true);
});

test('tones flag good, fair and poor readings and the bands get one verdict', async () => {
  const { sfiTone, kpTone, aTone, scaleTone, bandTone, overallOutlook, meterPercent } = await import('../public/solar.js');
  assert.deepEqual([sfiTone(160), sfiTone(105), sfiTone(75), sfiTone(null)], ['good', 'fair', 'poor', null]);
  assert.deepEqual([kpTone(2.7), kpTone(4), kpTone(5.3), kpTone(null)], ['good', 'fair', 'poor', null]);
  assert.deepEqual([aTone(5), aTone(12), aTone(56)], ['good', 'fair', 'poor']);
  assert.deepEqual([scaleTone(0), scaleTone(2), scaleTone(3)], ['good', 'fair', 'poor']);
  assert.equal(bandTone('—'), null);

  assert.equal(overallOutlook(bandConditions({ sfi: 105, kp: 2.7, rLevel: 0 })), 'Good');
  assert.equal(overallOutlook(bandConditions({ sfi: 80, kp: 4.3, rLevel: 0 })), 'Fair');
  assert.equal(overallOutlook(bandConditions({ sfi: 160, kp: 6.0, rLevel: 0 })), 'Poor');
  assert.equal(overallOutlook(bandConditions({ sfi: null, kp: null })), null);

  assert.equal(meterPercent(140, 60, 220), 50);
  assert.equal(meterPercent(400, 60, 220), 100);
  assert.equal(meterPercent(null, 0, 50), 0);
});
