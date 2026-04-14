import { kmlToPoints, haversine, initialBearing } from '../src/kml-parser';

const GX_TRACK_KML = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
  <Document><Placemark><gx:Track>
    <when>2020-01-01T00:00:00Z</when>
    <when>2020-01-01T00:00:10Z</when>
    <gx:coord>-122.0 37.0 100</gx:coord>
    <gx:coord>-122.001 37.001 110</gx:coord>
  </gx:Track></Placemark></Document>
</kml>`;

const LINESTRING_KML = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document><Placemark>
    <LineString>
      <coordinates>
        -122.0,37.0,100
        -122.001,37.001,110
        -122.002,37.002,120
      </coordinates>
    </LineString>
  </Placemark></Document>
</kml>`;

describe('kmlToPoints — gx:Track parsing', () => {
  it('parses two points with correct relative times', () => {
    const points = kmlToPoints(GX_TRACK_KML);
    expect(points.length).toBe(2);
    expect(points[0][5]).toBe(0.0);
    expect(points[1][5]).toBe(10.0);
  });

  it('derives speed and course for subsequent points', () => {
    const points = kmlToPoints(GX_TRACK_KML);
    const [, , , speed, course] = points[1];
    expect(speed).toBeGreaterThan(0);
    expect(course).toBeGreaterThanOrEqual(0);
    expect(course).toBeLessThan(360);
  });

  it('seeds first-point speed/course with cross-port placeholder (0.20, 0.0)', () => {
    // Must match Python reference (kml_parser.py) and Swift port (KMLParser.swift)
    // so the three implementations produce identical encoded output for a given KML.
    const points = kmlToPoints(GX_TRACK_KML);
    expect(points[0][3]).toBe(0.20);
    expect(points[0][4]).toBe(0.0);
  });

  it('preserves lat, lng, alt from gx:coord', () => {
    const points = kmlToPoints(GX_TRACK_KML);
    expect(points[0][0]).toBeCloseTo(37.0, 6);
    expect(points[0][1]).toBeCloseTo(-122.0, 6);
    expect(points[0][2]).toBeCloseTo(100.0, 6);
    expect(points[1][2]).toBeCloseTo(110.0, 6);
  });

  it('computes derived speed consistent with haversine/dt', () => {
    const points = kmlToPoints(GX_TRACK_KML);
    const distM = haversine(37.0, -122.0, 37.001, -122.001);
    const expectedKts = (distM / 10) * 1.9438444924406048;
    expect(points[1][3]).toBeCloseTo(expectedKts, 6);
  });
});

describe('kmlToPoints — LineString fallback', () => {
  it('parses three points with uniform 5s interval', () => {
    const points = kmlToPoints(LINESTRING_KML, 5.0);
    expect(points.length).toBe(3);
    expect(points.map(p => p[5])).toEqual([0.0, 5.0, 10.0]);
  });

  it('honors custom uniform interval', () => {
    const points = kmlToPoints(LINESTRING_KML, 2.0);
    expect(points.map(p => p[5])).toEqual([0.0, 2.0, 4.0]);
  });

  it('derives speed for non-first points (uniform interval)', () => {
    const points = kmlToPoints(LINESTRING_KML, 5.0);
    expect(points[1][3]).toBeGreaterThan(0);
    expect(points[2][3]).toBeGreaterThan(0);
  });

  it('emits course in [0, 360) for derived points', () => {
    const points = kmlToPoints(LINESTRING_KML, 5.0);
    for (const p of points.slice(1)) {
      expect(p[4]).toBeGreaterThanOrEqual(0);
      expect(p[4]).toBeLessThan(360);
    }
  });
});

describe('kmlToPoints — altitude units', () => {
  it('returns meters by default', () => {
    const points = kmlToPoints(GX_TRACK_KML);
    expect(points[0][2]).toBeCloseTo(100.0, 6);
    expect(points[1][2]).toBeCloseTo(110.0, 6);
  });

  it('converts to feet when units="feet"', () => {
    const FT_PER_M = 3.280839895;
    const points = kmlToPoints(GX_TRACK_KML, 5.0, 'feet');
    expect(points[0][2]).toBeCloseTo(100.0 * FT_PER_M, 3);
    expect(points[1][2]).toBeCloseTo(110.0 * FT_PER_M, 3);
  });

  it('does not alter lat/lng/time when converting altitude', () => {
    const meters = kmlToPoints(GX_TRACK_KML, 5.0, 'meters');
    const feet = kmlToPoints(GX_TRACK_KML, 5.0, 'feet');
    for (let i = 0; i < meters.length; i++) {
      expect(feet[i][0]).toBe(meters[i][0]);
      expect(feet[i][1]).toBe(meters[i][1]);
      expect(feet[i][5]).toBe(meters[i][5]);
    }
  });
});

describe('kmlToPoints — error handling', () => {
  it('throws on KML with neither gx:Track nor LineString', () => {
    const bare = `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document/></kml>`;
    expect(() => kmlToPoints(bare)).toThrow();
  });

  it('returns [] when track has no coord/when pairs', () => {
    const empty = `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2"><Document><Placemark><gx:Track></gx:Track></Placemark></Document></kml>`;
    expect(kmlToPoints(empty)).toEqual([]);
  });
});

describe('haversine / initialBearing — sanity', () => {
  it('haversine returns 0 for identical points', () => {
    expect(haversine(37, -122, 37, -122)).toBe(0);
  });

  it('haversine returns ~111km for 1° of latitude', () => {
    const d = haversine(37, -122, 38, -122);
    expect(d).toBeGreaterThan(110_000);
    expect(d).toBeLessThan(112_000);
  });

  it('initialBearing is ~0° due north', () => {
    const b = initialBearing(37, -122, 38, -122);
    expect(b).toBeLessThan(0.01);
  });

  it('initialBearing is ~90° due east', () => {
    const b = initialBearing(37, -122, 37, -121);
    expect(b).toBeGreaterThan(89.5);
    expect(b).toBeLessThan(90.5);
  });

  it('initialBearing is always in [0, 360)', () => {
    const cases: Array<[number, number, number, number]> = [
      [37, -122, 38, -122],
      [37, -122, 36, -122],
      [37, -122, 37, -121],
      [37, -122, 37, -123],
      [0, 0, 45, 45],
    ];
    for (const [a, b, c, d] of cases) {
      const br = initialBearing(a, b, c, d);
      expect(br).toBeGreaterThanOrEqual(0);
      expect(br).toBeLessThan(360);
    }
  });
});
