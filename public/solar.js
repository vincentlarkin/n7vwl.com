export const SWPC_ENDPOINTS = {
  flux: 'https://services.swpc.noaa.gov/products/summary/10cm-flux.json',
  kp: 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json',
  scales: 'https://services.swpc.noaa.gov/products/noaa-scales.json',
};

function finiteNum(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Parse SWPC UTC time_tag strings ("2026-12-13T20:00:00" or "2026-12-13 20:00:00.000") as UTC ISO. */
export function parseUtcTag(tag) {
  if (typeof tag !== 'string' || !tag.trim()) return null;
  const normalized = tag.trim().replace(' ', 'T');
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(normalized) ? normalized : normalized + 'Z';
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export function parseFlux(data) {
  const row = Array.isArray(data) ? data[data.length - 1] : data;
  const sfi = finiteNum(row?.flux ?? row?.Flux);
  if (sfi === null) throw new Error('Invalid solar flux payload');
  return {
    sfi: Math.round(sfi),
    timestamp: parseUtcTag(row?.time_tag ?? row?.TimeStamp),
  };
}

export function parseKp(data) {
  if (!Array.isArray(data) || !data.length) throw new Error('Invalid Kp payload');
  for (let i = data.length - 1; i >= 0; i -= 1) {
    const row = data[i];
    if (Array.isArray(row)) {
      if (i === 0 && typeof row[1] === 'string' && Number.isNaN(Number(row[1]))) continue;
      const kp = finiteNum(row[1]);
      if (kp === null) continue;
      return {
        kp: Math.round(kp * 10) / 10,
        a: finiteNum(row[2]) === null ? null : Math.round(finiteNum(row[2])),
        timestamp: parseUtcTag(row[0]),
      };
    }
    if (row && typeof row === 'object') {
      const kp = finiteNum(row.Kp ?? row.kp ?? row.kp_index);
      if (kp === null) continue;
      const aVal = finiteNum(row.a_running ?? row.a_index);
      return {
        kp: Math.round(kp * 10) / 10,
        a: aVal === null ? null : Math.round(aVal),
        timestamp: parseUtcTag(row.time_tag),
      };
    }
  }
  throw new Error('No numeric Kp entry found');
}

export function parseScales(data) {
  const cur = data?.['0'];
  if (!cur || typeof cur !== 'object') throw new Error('Invalid NOAA scales payload');
  const readScale = (entry) => {
    const n = finiteNum(entry?.Scale);
    const text = typeof entry?.Text === 'string' && entry.Text.trim() ? entry.Text.trim() : null;
    return { level: n === null ? 0 : Math.max(0, Math.round(n)), text: text || 'none' };
  };
  const stamp = cur.DateStamp && cur.TimeStamp ? parseUtcTag(`${cur.DateStamp}T${cur.TimeStamp}`) : null;
  return {
    g: readScale(cur.G),
    r: readScale(cur.R),
    s: readScale(cur.S),
    timestamp: stamp,
  };
}

export function sfiLabel(sfi) {
  if (sfi === null || sfi === undefined) return '—';
  if (sfi >= 150) return 'High';
  if (sfi >= 90) return 'Moderate';
  return 'Low';
}

export function kpLabel(kp) {
  if (kp === null || kp === undefined) return '—';
  if (kp >= 5) return 'Storm';
  if (kp >= 4) return 'Unsettled';
  return 'Quiet';
}

export function aLabel(a) {
  if (a === null || a === undefined) return '—';
  if (a >= 30) return 'Storm';
  if (a >= 16) return 'Active';
  if (a >= 8) return 'Unsettled';
  return 'Quiet';
}

/** Standard HF band condition outlook derived from SFI, Kp, and NOAA Radio Blackout (R) scale. */
export function bandConditions({ sfi, kp, rLevel = 0 }) {
  if (sfi === null || kp === null) {
    return [
      { band: '80m–40m', status: '—' },
      { band: '30m–20m', status: '—' },
      { band: '17m–15m', status: '—' },
      { band: '12m–10m', status: '—' },
    ];
  }
  if (rLevel >= 2) {
    return [
      { band: '80m–40m', status: rLevel >= 3 ? 'Poor' : 'Fair' },
      { band: '30m–20m', status: 'Poor' },
      { band: '17m–15m', status: 'Poor' },
      { band: '12m–10m', status: 'Poor' },
    ];
  }
  const storm = kp >= 5;
  const lowBand = kp >= 6 ? 'Poor' : kp >= 4 ? 'Fair' : 'Good';
  const midBand = storm ? 'Fair' : sfi >= 90 && kp <= 3 ? 'Good' : 'Fair';
  const upperMid = storm ? 'Poor' : sfi >= 120 && kp <= 3 ? 'Good' : sfi >= 85 && kp <= 4 ? 'Fair' : 'Poor';
  const highBand = storm ? 'Poor' : sfi >= 150 && kp <= 3 ? 'Good' : sfi >= 100 && kp <= 3 ? 'Fair' : 'Poor';
  return [
    { band: '80m–40m', status: lowBand },
    { band: '30m–20m', status: midBand },
    { band: '17m–15m', status: upperMid },
    { band: '12m–10m', status: highBand },
  ];
}

/* Tones say whether a reading is good, fair, or poor for radio: higher flux helps, higher Kp / A / NOAA scales hurt. */
export function sfiTone(sfi) {
  if (sfi === null || sfi === undefined) return null;
  if (sfi >= 120) return 'good';
  if (sfi >= 90) return 'fair';
  return 'poor';
}

export function kpTone(kp) {
  if (kp === null || kp === undefined) return null;
  if (kp >= 5) return 'poor';
  if (kp >= 4) return 'fair';
  return 'good';
}

export function aTone(a) {
  if (a === null || a === undefined) return null;
  if (a >= 30) return 'poor';
  if (a >= 8) return 'fair';
  return 'good';
}

export function scaleTone(level) {
  if (level === null || level === undefined) return null;
  if (level >= 3) return 'poor';
  if (level >= 1) return 'fair';
  return 'good';
}

export function bandTone(status) {
  return status === 'Good' ? 'good' : status === 'Fair' ? 'fair' : status === 'Poor' ? 'poor' : null;
}

/** One-word verdict across the band outlook (Good 2, Fair 1, Poor 0 points per band group). */
export function overallOutlook(bands) {
  if (!Array.isArray(bands) || !bands.length || bands.some((b) => !bandTone(b.status))) return null;
  const score = bands.reduce((sum, b) => sum + (b.status === 'Good' ? 2 : b.status === 'Fair' ? 1 : 0), 0);
  const max = bands.length * 2;
  if (score >= max * 0.75) return 'Good';
  if (score >= max * 0.25) return 'Fair';
  return 'Poor';
}

/** 0–100 fill for the SFI and A-index meters. */
export function meterPercent(value, min, max) {
  if (value === null || value === undefined || !Number.isFinite(value)) return 0;
  return Math.round(Math.min(1, Math.max(0, (value - min) / (max - min))) * 100);
}

export function isSolarStale(iso, now = Date.now()) {
  if (!iso) return false;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return true;
  return now - ms > 12 * 60 * 60 * 1000;
}
