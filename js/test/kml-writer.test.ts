import { pointsToKML, kmlToPoints } from '../src';
import { Point6DTuple } from '../src/types';

const SAMPLE: Point6DTuple[] = [
  [37.000, -122.000, 1000, 120, 45, 0],
  [37.010, -121.990, 1500, 130, 47, 30],
  [37.020, -121.980, 2000, 135, 50, 60],
  [37.030, -121.975, 2500, 140, 52, 90],
];

describe('pointsToKML', () => {
  it('emits a valid KML string with gx:Track', () => {
    const kml = pointsToKML(SAMPLE, { referenceTime: new Date('2024-01-01T00:00:00Z') });
    expect(kml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(kml).toContain('<kml xmlns="http://www.opengis.net/kml/2.2"');
    expect(kml).toContain('<gx:Track>');
    expect(kml).toContain('</gx:Track>');
    expect(kml.match(/<when>/g)?.length).toBe(SAMPLE.length);
    expect(kml.match(/<gx:coord>/g)?.length).toBe(SAMPLE.length);
  });

  it('writes altitude in meters by default when input is feet', () => {
    const FT_TO_M = 0.3048;
    const kml = pointsToKML(SAMPLE, { referenceTime: 0 });
    const firstAltM = SAMPLE[0][2] * FT_TO_M;
    expect(kml).toContain(firstAltM.toFixed(2));
  });

  it('keeps altitude unchanged when units is meters', () => {
    const kml = pointsToKML(SAMPLE, { units: 'meters', referenceTime: 0 });
    expect(kml).toContain(SAMPLE[0][2].toFixed(2));
  });

  it('stamps each point with referenceTime + t seconds', () => {
    const ref = new Date('2024-06-15T10:00:00Z');
    const kml = pointsToKML(SAMPLE, { referenceTime: ref });
    expect(kml).toContain('2024-06-15T10:00:00.000Z');
    expect(kml).toContain('2024-06-15T10:00:30.000Z');
    expect(kml).toContain('2024-06-15T10:01:30.000Z');
  });

  it('round-trips lat/lng/alt/time through kmlToPoints', () => {
    const kml = pointsToKML(SAMPLE, { referenceTime: new Date('2024-01-01T00:00:00Z') });
    const reimported = kmlToPoints(kml, 5.0, 'feet');

    expect(reimported.length).toBe(SAMPLE.length);
    for (let i = 0; i < SAMPLE.length; i++) {
      expect(reimported[i][0]).toBeCloseTo(SAMPLE[i][0], 5);
      expect(reimported[i][1]).toBeCloseTo(SAMPLE[i][1], 5);
      expect(reimported[i][2]).toBeCloseTo(SAMPLE[i][2], 1);
      expect(reimported[i][5]).toBeCloseTo(SAMPLE[i][5], 2);
    }
  });

  it('re-derives speed/course on re-import (not identical to input)', () => {
    const kml = pointsToKML(SAMPLE, { referenceTime: 0 });
    const reimported = kmlToPoints(kml, 5.0, 'feet');
    // Speed and course are computed from haversine/bearing; they are in
    // plausible ranges but will not equal the original values exactly.
    for (let i = 1; i < reimported.length; i++) {
      expect(reimported[i][3]).toBeGreaterThan(0);
      expect(reimported[i][4]).toBeGreaterThanOrEqual(0);
      expect(reimported[i][4]).toBeLessThan(360);
    }
  });

  it('accepts Point6D object inputs', () => {
    const objects = SAMPLE.map(p => ({
      lat: p[0], lng: p[1], alt: p[2], speed: p[3], course: p[4], time: p[5],
    }));
    const kml = pointsToKML(objects, { referenceTime: 0 });
    const parsed = kmlToPoints(kml, 5.0, 'feet');
    expect(parsed.length).toBe(objects.length);
  });

  it('escapes XML in name/description', () => {
    const kml = pointsToKML(SAMPLE, {
      name: 'Flight <A & B>',
      description: '"quoted" & risky',
      referenceTime: 0,
    });
    expect(kml).toContain('Flight &lt;A &amp; B&gt;');
    expect(kml).toContain('&quot;quoted&quot; &amp; risky');
    expect(kml).not.toContain('<A & B>');
  });

  it('produces empty gx:Track contents for empty input', () => {
    const kml = pointsToKML([], { referenceTime: 0 });
    expect(kml).toContain('<gx:Track>');
    expect(kml).toContain('</gx:Track>');
    expect(kml.match(/<when>/g)).toBeNull();
  });
});
