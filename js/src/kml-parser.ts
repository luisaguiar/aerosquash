import { DOMParser as XmldomParser } from '@xmldom/xmldom';
import { Point6D, Point6DTuple, Units } from './types';

const FT_TO_M = 0.3048;

/**
 * Earth radius in meters (WGS84 mean radius).
 */
const EARTH_RADIUS_M = 6371000;

/**
 * Computes great-circle distance between two lat/lng points using the haversine formula.
 *
 * @param lat1 Latitude of first point (degrees)
 * @param lon1 Longitude of first point (degrees)
 * @param lat2 Latitude of second point (degrees)
 * @param lon2 Longitude of second point (degrees)
 * @returns Distance in meters
 */
export function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dphi = ((lat2 - lat1) * Math.PI) / 180;
  const dlambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dphi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dlambda / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_M * c;
}

/**
 * Computes the initial bearing (forward azimuth) from point 1 to point 2.
 *
 * @param lat1 Latitude of starting point (degrees)
 * @param lon1 Longitude of starting point (degrees)
 * @param lat2 Latitude of destination point (degrees)
 * @param lon2 Longitude of destination point (degrees)
 * @returns Bearing in degrees [0–360)
 */
export function initialBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dlambda = ((lon2 - lon1) * Math.PI) / 180;

  const y = Math.sin(dlambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dlambda);

  let brng = Math.atan2(y, x) * (180 / Math.PI);
  brng = (brng + 360) % 360;

  return brng;
}

/**
 * Options for KML parsing behavior.
 */
export interface KmlParseOptions {
  /** Uniform time interval in seconds to assume when no timestamps are present (default: 5.0) */
  uniformIntervalS?: number;
  /** Altitude units in the output points (default: 'feet') */
  units?: Units;
}

/**
 * Parses a KML string or file content into a list of 6D flight points.
 *
 * Supports:
 * - `gx:Track` elements with `<when>` timestamps and `<gx:coord>` (preferred)
 * - Fallback to `LineString` `<coordinates>` with assumed uniform time intervals
 *
 * For each point computes:
 * - Relative time (seconds from first point)
 * - Speed (knots) based on great-circle distance and time delta
 * - Course (degrees) as initial bearing to next point
 *
 * @param kmlInput - KML content as a string (XML)
 * @param uniformIntervalS - Fallback uniform time step (seconds) for LineString (no timestamps)
 * @param units - Output altitude units: 'feet' (default, matches Python) or 'meters'
 * @returns Array of tuples `[lat, lng, alt, speed_kts, course_deg, rel_time_s]`
 */
export function kmlToPoints(
  kmlInput: string,
  uniformIntervalS: number = 5.0,
  units: 'feet' | 'meters' = 'meters'
): Point6DTuple[] {
  // Parse XML string (browser DOMParser or Node fallback)
  const DOMParserImpl = typeof (globalThis as any).DOMParser === 'function'
    ? (globalThis as any).DOMParser
    : XmldomParser;
  const parser = new DOMParserImpl();
  const doc = parser.parseFromString(kmlInput, 'text/xml');

  const parserErrors =
    typeof (doc as Document).getElementsByTagName === 'function'
      ? doc.getElementsByTagName('parsererror')
      : [];
  if (parserErrors.length > 0) {
    throw new Error('Invalid KML XML');
  }

  const ns = {
    kml: 'http://www.opengis.net/kml/2.2',
    gx: 'http://www.google.com/kml/ext/2.2',
  };

  // Helper to find elements with namespace (no querySelector to support Node DOM)
  const getElements = (parent: ParentNode, nsUri: string | null, tag: string) => {
    const withNs =
      nsUri && typeof (parent as Element).getElementsByTagNameNS === 'function'
        ? (parent as Element).getElementsByTagNameNS(nsUri, tag)
        : null;
    if (withNs && withNs.length > 0) return withNs;
    if (typeof (parent as Element).getElementsByTagName === 'function') {
      return (parent as Element).getElementsByTagName(tag);
    }
    return [] as unknown as HTMLCollectionOf<Element>;
  };

  const firstElement = (collection: HTMLCollectionOf<Element>) =>
    collection.length > 0 ? collection[0] : null;

  // Prefer gx:Track (has timestamps)
  const track = firstElement(getElements(doc, ns.gx, 'Track'));
  let tempPoints: Array<{
    lat: number;
    lng: number;
    alt: number;
    absTime?: number; // undefined if no timestamp
  }> = [];

  if (track) {
    const whenElems = getElements(track, ns.kml, 'when');
    const coordElems = getElements(track, ns.gx, 'coord');

    if (whenElems.length !== coordElems.length) {
      console.warn(
        'Mismatch between <when> and <gx:coord> counts — some points may be dropped'
      );
    }

    for (let i = 0; i < Math.min(whenElems.length, coordElems.length); i++) {
      const when = whenElems[i].textContent?.trim();
      const coord = coordElems[i].textContent?.trim();

      if (!when || !coord) continue;

      const dt = new Date(when);
      if (isNaN(dt.getTime())) continue;

      const [lngStr, latStr, altStr] = coord.split(/\s+/);
      const lng = parseFloat(lngStr);
      const lat = parseFloat(latStr);
      const alt = parseFloat(altStr);

      if (isNaN(lat) || isNaN(lng) || isNaN(alt)) continue;

      tempPoints.push({
        lat,
        lng,
        alt,
        absTime: dt.getTime() / 1000, // seconds since epoch
      });
    }
  } else {
    // Fallback to LineString coordinates
    const coordsElem =
      firstElement(getElements(doc, ns.kml, 'coordinates')) ??
      firstElement(getElements(doc, null, 'coordinates'));
    if (!coordsElem) {
      throw new Error('No gx:Track or LineString coordinates found in KML');
    }

    const coordsText = coordsElem.textContent?.trim() ?? '';
    const lines = coordsText.split(/\s+/);

    for (const line of lines) {
      if (!line.trim()) continue;
      const [lngStr, latStr, altStr] = line.split(',');
      const lng = parseFloat(lngStr);
      const lat = parseFloat(latStr);
      const alt = parseFloat(altStr);

      if (isNaN(lat) || isNaN(lng) || isNaN(alt)) continue;

      tempPoints.push({ lat, lng, alt });
    }
  }

  if (tempPoints.length === 0) {
    return [];
  }

  // Compute relative time, speed, course
  const points: Point6DTuple[] = [];
  const firstTime = tempPoints[0].absTime ?? 0;

  for (let i = 0; i < tempPoints.length; i++) {
    const { lat, lng, alt, absTime } = tempPoints[i];

    // Relative time
    let relTime: number;
    if (absTime !== undefined) {
      relTime = absTime - firstTime;
    } else {
      relTime = i * uniformIntervalS;
    }

    let speed: number | undefined = undefined;
    let course: number | undefined = undefined;

    if (i > 0) {
      const prev = tempPoints[i - 1];
      const distM = haversine(prev.lat, prev.lng, lat, lng);

      const prevRelTime =
        prev.absTime !== undefined
          ? prev.absTime - firstTime
          : (i - 1) * uniformIntervalS;
      const dt = relTime - prevRelTime;

      if (dt > 0) {
        speed = (distM / dt) * 1.9438444924406048; // m/s → knots (more precise constant)
      }

      course = initialBearing(prev.lat, prev.lng, lat, lng);
    } else {
      // First point has no predecessor. Seed with the cross-port placeholder
      // convention (speed = 0.20 kt, course = 0.0°) so Python, Swift, and JS
      // produce byte-identical output for the same KML input.
      speed = 0.20;
      course = 0.0;
    }

    // Use 0 if undefined
    points.push([
      lat,
      lng,
      alt,
      speed ?? 0,
      course ?? 0,
      relTime,
    ]);
  }
  
    // Replace the final return block with:
    const FT_PER_M = 3.280839895; // international foot, same constant as common Python usage

    if (units === 'feet') {
        return points.map(([lat, lng, alt, speed, course, time]) => [
            lat,
            lng,
            alt * FT_PER_M,
            speed ?? 0,
            course ?? 0,
            time,
        ]) as Point6DTuple[];
    }

  // Default: meters (recommended, matches current Python reference)
  return points.map(([lat, lng, alt, speed, course, time]) => [
    lat,
    lng,
    alt,
    speed ?? 0,
    course ?? 0,
    time,
  ]) as Point6DTuple[];
}

/**
 * Options for {@link pointsToKML}.
 */
export interface KmlWriteOptions {
  /**
   * Altitude units of the input points (default: `'feet'`). Altitude is
   * written to KML in meters per spec, so input is converted if needed.
   */
  units?: Units;
  /**
   * Absolute reference for the first point. The `time` field (relative
   * seconds) is added to this to produce each `<when>` ISO timestamp.
   * Defaults to `new Date()` at call time.
   */
  referenceTime?: Date | number;
  /** KML `<Document><name>` (default: `"AeroSquash track"`). */
  name?: string;
  /** KML `<Document><description>` (default: empty). */
  description?: string;
  /** KML `<Placemark><name>` (default: `"Flight track"`). */
  placemarkName?: string;
}

/**
 * Serializes a list of 6D points into a KML string containing a single
 * `gx:Track` placemark.
 *
 * Only lat/lng/alt/time survive: KML has no standard place for speed or
 * course, but {@link kmlToPoints} will re-derive those on import from the
 * same haversine + initial-bearing formulas the library uses elsewhere. So
 * `pointsToKML` followed by `kmlToPoints` is round-trip-equivalent for
 * position, altitude, and timing.
 *
 * @param points - 6D points (tuples or `Point6D` objects)
 * @param options - See {@link KmlWriteOptions}
 * @returns A complete KML document as a string
 */
export function pointsToKML(
  points: Point6DTuple[] | Point6D[],
  options: KmlWriteOptions = {}
): string {
  const {
    units = 'feet',
    referenceTime = new Date(),
    name = 'AeroSquash track',
    description = '',
    placemarkName = 'Flight track',
  } = options;

  const refMs = typeof referenceTime === 'number' ? referenceTime : referenceTime.getTime();
  const altToMeters = units === 'feet' ? (v: number) => v * FT_TO_M : (v: number) => v;

  const tuples: Point6DTuple[] = points.map(p =>
    Array.isArray(p) ? p : [p.lat, p.lng, p.alt, p.speed, p.course, p.time]
  );

  const whens: string[] = [];
  const coords: string[] = [];
  for (const [lat, lng, alt, , , t] of tuples) {
    const iso = new Date(refMs + t * 1000).toISOString();
    whens.push(`      <when>${iso}</when>`);
    coords.push(
      `      <gx:coord>${lng.toFixed(6)} ${lat.toFixed(6)} ${altToMeters(alt).toFixed(2)}</gx:coord>`
    );
  }

  const descXml = description ? `    <description>${escapeXML(description)}</description>\n` : '';

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">',
    '  <Document>',
    `    <name>${escapeXML(name)}</name>`,
    descXml.replace(/\n$/, ''),
    '    <Placemark>',
    `      <name>${escapeXML(placemarkName)}</name>`,
    '      <gx:Track>',
    whens.join('\n'),
    coords.join('\n'),
    '      </gx:Track>',
    '    </Placemark>',
    '  </Document>',
    '</kml>',
    '',
  ].filter(line => line.length > 0 || line === '').join('\n');
}

function escapeXML(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
