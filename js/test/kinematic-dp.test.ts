import {
  kinematicDP,
  encodePolyline,
  decodePolyline,
  compareSimplifiedDecoded,
} from '../src';
import * as fs from 'fs';
import * as path from 'path';
import { Point6DTuple } from '../src/types';
import { sampleDatasetEps1000 } from './golden/flight-pattern-eps1000';

const loadTuples = (file: string): Point6DTuple[] =>
  (JSON.parse(
    fs.readFileSync(path.join(__dirname, 'golden', file), 'utf-8')
  ) as number[][]).map(p => p as Point6DTuple);

const fullDataset = loadTuples('flight-pattern-dataset.json');
const eps100mDataset = loadTuples('flight-pattern-eps100m.json');

describe('kinematicDP — sample dataset (49 pts, eps1000m)', () => {
  it('keeps all points for small epsilon (matches Python reference)', () => {
    const simplified = kinematicDP(sampleDatasetEps1000, 10, { units: 'feet' });
    expect(simplified.length).toBe(49);
    expect(simplified[0].lat).toBeCloseTo(36.349687, 5);
    expect(simplified[0].alt).toBeCloseTo(371.9, 2);
    expect(simplified[48].time).toBeCloseTo(2607.4700000286102, 2);
  });

  it('simplifies aggressively for very large epsilon', () => {
    const simplified = kinematicDP(sampleDatasetEps1000, 10000, { units: 'feet' });
    expect(simplified.length).toBeLessThan(49);
  });
});

describe('kinematicDP — edge cases', () => {
  it('returns [] for empty input', () => {
    expect(kinematicDP([], 10)).toEqual([]);
  });

  it('returns the single point unchanged', () => {
    const pt: Point6DTuple = [37.0, -122.0, 1000.0, 0.0, 0.0, 0.0];
    const out = kinematicDP([pt], 10);
    expect(out.length).toBe(1);
    expect(out[0]).toEqual({
      lat: 37.0, lng: -122.0, alt: 1000.0, speed: 0.0, course: 0.0, time: 0.0,
    });
  });

  it('returns both points unchanged for length-2 input', () => {
    const pts: Point6DTuple[] = [
      [37.0, -122.0, 1000.0, 0.0, 0.0, 0.0],
      [37.00001, -122.0, 1000.0, 10.0, 0.0, 1.0],
    ];
    const out = kinematicDP(pts, 10);
    expect(out.length).toBe(2);
    expect(out[0].lat).toBe(pts[0][0]);
    expect(out[1].lat).toBe(pts[1][0]);
  });
});

describe('kinematicDP — invariants (port of Python test_kinematic_dp.py)', () => {
  const samplePoints: Point6DTuple[] = [
    [37.0, -122.0, 1000.0, 60.0, 0.0, 0.0],
    [37.00005, -122.00002, 1010.0, 62.0, 5.0, 4.0],
    [37.0001, -122.00005, 1020.0, 64.0, 10.0, 8.0],
    [37.0002, -122.00008, 1030.0, 63.0, 15.0, 12.0],
    [37.0003, -122.0001, 1040.0, 62.0, 20.0, 16.0],
  ];

  const straightLine: Point6DTuple[] = [
    [37.0, -122.0, 1000.0, 90.0, 0.0, 0.0],
    [37.0001, -122.0, 1002.0, 90.0, 0.0, 5.0],
    [37.0002, -122.0, 1004.0, 90.0, 0.0, 10.0],
    [37.0003, -122.0, 1006.0, 90.0, 0.0, 15.0],
  ];

  it('always preserves endpoints', () => {
    const simplified = kinematicDP(samplePoints, 100);
    expect(simplified[0].lat).toBe(samplePoints[0][0]);
    expect(simplified[simplified.length - 1].lat).toBe(
      samplePoints[samplePoints.length - 1][0]
    );
    expect(simplified[simplified.length - 1].time).toBe(
      samplePoints[samplePoints.length - 1][5]
    );
  });

  it('output time is strictly increasing', () => {
    const simplified = kinematicDP(samplePoints, 50);
    for (let i = 1; i < simplified.length; i++) {
      expect(simplified[i].time).toBeGreaterThan(simplified[i - 1].time);
    }
  });

  it('no duplicate consecutive points', () => {
    const simplified = kinematicDP(samplePoints, 50);
    for (let i = 1; i < simplified.length; i++) {
      const prev = simplified[i - 1];
      const cur = simplified[i];
      const same =
        prev.lat === cur.lat &&
        prev.lng === cur.lng &&
        prev.alt === cur.alt &&
        prev.time === cur.time;
      expect(same).toBe(false);
    }
  });

  it('collapses a constant straight line to endpoints', () => {
    const simplified = kinematicDP(straightLine, 0.1);
    expect(simplified.length).toBe(2);
    expect(simplified[0].lat).toBe(straightLine[0][0]);
    expect(simplified[1].time).toBe(straightLine[straightLine.length - 1][5]);
  });

  it('epsilon=0 keeps every vertex of a zigzag', () => {
    const zigzag: Point6DTuple[] = [
      [37.0, -122.0, 1000.0, 60.0, 0.0, 0.0],
      [37.00001, -122.00002, 1001.0, 60.0, 5.0, 1.0],
      [37.00002, -122.0, 1002.0, 60.0, 0.0, 2.0],
      [37.00003, -122.00002, 1003.0, 60.0, 5.0, 3.0],
      [37.00004, -122.0, 1004.0, 60.0, 0.0, 4.0],
    ];
    const simplified = kinematicDP(zigzag, 0);
    expect(simplified.length).toBe(zigzag.length);
  });

  it('huge epsilon keeps only the endpoints', () => {
    const simplified = kinematicDP(samplePoints, 1e6);
    expect(simplified.length).toBe(2);
    expect(simplified[0].lat).toBe(samplePoints[0][0]);
    expect(simplified[1].lat).toBe(samplePoints[samplePoints.length - 1][0]);
  });

  it('retains a mid point with a sharp speed + course change', () => {
    const pts: Point6DTuple[] = [
      [37.0, -122.0, 1000.0, 100.0, 0.0, 0.0],
      [37.000009, -122.000005, 1000.0, 600.0, 180.0, 5.0],
      [37.000018, -122.000018, 1000.0, 100.0, 180.0, 10.0],
    ];
    const simplified = kinematicDP(pts, 50);
    expect(simplified.length).toBe(3);
  });

  it('is unit-consistent between feet and meters', () => {
    const FT_TO_M = 0.3048;
    const inFeet = samplePoints;
    const inMeters: Point6DTuple[] = samplePoints.map(p => [
      p[0],
      p[1],
      p[2] * FT_TO_M,
      p[3],
      p[4],
      p[5],
    ]);
    const simplifiedFt = kinematicDP(inFeet, 1000, { units: 'feet' });
    const simplifiedM = kinematicDP(inMeters, 1000 * FT_TO_M, { units: 'meters' });

    expect(simplifiedFt.length).toBe(simplifiedM.length);
    for (let i = 0; i < simplifiedFt.length; i++) {
      expect(simplifiedFt[i].lat).toBeCloseTo(simplifiedM[i].lat, 9);
      expect(simplifiedFt[i].lng).toBeCloseTo(simplifiedM[i].lng, 9);
      expect(simplifiedFt[i].speed).toBeCloseTo(simplifiedM[i].speed, 9);
      expect(simplifiedFt[i].course).toBeCloseTo(simplifiedM[i].course, 9);
      expect(simplifiedFt[i].time).toBeCloseTo(simplifiedM[i].time, 9);
      expect(simplifiedFt[i].alt * FT_TO_M).toBeCloseTo(simplifiedM[i].alt, 6);
    }
  });
});

describe('kinematicDP — golden vectors against Python reference', () => {
  // Expected simplified counts come from reference/tests/data/test-results.json,
  // which was generated by running the Python reference implementation over the
  // same inputs. If these change, the JS port has diverged from the reference.

  it('flight_pattern_dataset (2466 pts) eps=10 ft → 659 points', () => {
    const simplified = kinematicDP(fullDataset, 10, { units: 'feet' });
    expect(simplified.length).toBe(659);
  });

  it('flight_pattern_dataset (2466 pts) eps=50 ft → 267 points', () => {
    const simplified = kinematicDP(fullDataset, 50, { units: 'feet' });
    expect(simplified.length).toBe(267);
  });

  it('flight_pattern_dataset (2466 pts) eps=150 ft → 166 points', () => {
    const simplified = kinematicDP(fullDataset, 150, { units: 'feet' });
    expect(simplified.length).toBe(166);
  });

  it('flight_pattern_eps100m (131 pts) eps=150 ft → 128 points', () => {
    const simplified = kinematicDP(eps100mDataset, 150, { units: 'feet' });
    expect(simplified.length).toBe(128);
  });

  it('full-dataset eps=150 polyline encodes to 3678 chars', () => {
    const simplified = kinematicDP(fullDataset, 150, { units: 'feet' });
    const tuples: Point6DTuple[] = simplified.map(p => [
      p.lat,
      p.lng,
      p.alt,
      p.speed,
      p.course,
      p.time,
    ]);
    const encoded = encodePolyline(tuples, 'feet');
    expect(encoded.length).toBe(3678);
  });
});

describe('Round-trip — sample dataset', () => {
  it('matches golden vector with tolerances', () => {
    const simplified = kinematicDP(sampleDatasetEps1000, 32, { units: 'feet' });
    const tuples: Point6DTuple[] = simplified.map(p => [
      p.lat,
      p.lng,
      p.alt,
      p.speed,
      p.course,
      p.time,
    ]);
    const encoded = encodePolyline(tuples, 'feet');
    const decoded = decodePolyline(encoded, 'feet');
    const result = compareSimplifiedDecoded(tuples, decoded);
    expect(result.ok).toBe(true);
  });
});

describe('Round-trip — full dataset', () => {
  it('2466-pt dataset eps=50 round-trips within tolerance', () => {
    const simplified = kinematicDP(fullDataset, 50, { units: 'feet' });
    const tuples: Point6DTuple[] = simplified.map(p => [
      p.lat,
      p.lng,
      p.alt,
      p.speed,
      p.course,
      p.time,
    ]);
    const encoded = encodePolyline(tuples, 'feet');
    const decoded = decodePolyline(encoded, 'feet');
    expect(decoded.length).toBe(tuples.length);
    for (let i = 0; i < tuples.length; i++) {
      expect(decoded[i][0]).toBeCloseTo(tuples[i][0], 4);
      expect(decoded[i][1]).toBeCloseTo(tuples[i][1], 4);
      expect(decoded[i][2]).toBeCloseTo(tuples[i][2], 2);
    }
  });
});
