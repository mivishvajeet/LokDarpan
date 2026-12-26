export function parseInitialParams(search, validTabs, validYears, validLayers) {
  const params = new URLSearchParams(search);
  const rawYear = params.get('year');
  const parsedYear = rawYear === 'current' ? 'current' : Number(rawYear);
  const year =
    parsedYear === 'current'
      ? 'current'
      : Number.isInteger(parsedYear) && validYears.includes(parsedYear)
        ? parsedYear
        : 2024;

  const rawTab = params.get('tab');
  const rawLayer = params.get('layer');

  return {
    tab: rawTab && validTabs.includes(rawTab) ? rawTab : 'map',
    year,
    layer: rawLayer && validLayers.includes(rawLayer) ? rawLayer : 'party',
    seat: params.get('seat')?.trim() || null,
  };
}

export function csvCell(value) {
  let raw;
  if (value === null || value === undefined) {
    raw = '';
  } else if (typeof value === 'object') {
    try {
      raw = JSON.stringify(value) ?? String(value);
    } catch {
      raw = String(value);
    }
  } else {
    raw = String(value);
  }

  // Treat untrusted spreadsheet formula prefixes as text.
  const safe = typeof value === 'string' && /^[\t\r ]*[=+@-]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function serializeCsv(headers, rows) {
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export async function fetchJson(path, signal, fetchImpl = fetch) {
  const response = await fetchImpl(path, { signal });
  if (!response.ok) {
    throw new Error(`Unable to load ${path} (HTTP ${response.status})`);
  }
  return response.json();
}
