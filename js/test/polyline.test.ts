// js/test/polyline.test.ts

import { encodePolyline, decodePolyline } from '../src/polyline';
import { Point6DTuple } from '../src/types';

describe('polyline encoding/decoding', () => {
  const samplePoints: Point6DTuple[] = [
    [37.7749, -122.4194, 1000, 120, 45, 0],
    [37.7750, -122.4180, 1050, 125, 50, 10],
    [37.7760, -122.4170, 1100, 130, 55, 20],
  ];

  it('should roundtrip encode and decode correctly with feet', () => {
    const encoded = encodePolyline(samplePoints, 'feet');
    const decoded = decodePolyline(encoded, 'feet');

    expect(decoded.length).toBe(samplePoints.length);
    for (let i = 0; i < samplePoints.length; i++) {
      expect(decoded[i][0]).toBeCloseTo(samplePoints[i][0], 5); // lat
      expect(decoded[i][1]).toBeCloseTo(samplePoints[i][1], 5); // lng
      expect(decoded[i][2]).toBeCloseTo(samplePoints[i][2], 2); // alt (feet)
      expect(decoded[i][3]).toBeCloseTo(samplePoints[i][3], 4); // speed
      expect(decoded[i][4]).toBeCloseTo(samplePoints[i][4], 4); // course
      expect(decoded[i][5]).toBeCloseTo(samplePoints[i][5], 3); // time
    }
  });

  it('should roundtrip encode and decode correctly with meters', () => {
    const metersPoints: Point6DTuple[] = [
      [37.7749, -122.4194, 300, 120, 45, 0],
      [37.7750, -122.4180, 320, 125, 50, 10],
    ];

    const encoded = encodePolyline(metersPoints, 'meters');
    const decoded = decodePolyline(encoded, 'meters');

    expect(decoded.length).toBe(metersPoints.length);
    for (let i = 0; i < metersPoints.length; i++) {
      expect(decoded[i][0]).toBeCloseTo(metersPoints[i][0], 5);
      expect(decoded[i][1]).toBeCloseTo(metersPoints[i][1], 5);
      expect(decoded[i][2]).toBeCloseTo(metersPoints[i][2], 3); // alt (meters)
      expect(decoded[i][3]).toBeCloseTo(metersPoints[i][3], 4);
      expect(decoded[i][4]).toBeCloseTo(metersPoints[i][4], 4);
      expect(decoded[i][5]).toBeCloseTo(metersPoints[i][5], 3);
    }
  });

  it('should handle course wrapping correctly', () => {
    // Test wrapping from 350° to 10° (should be +20° delta, not -340°)
    const wrappingPoints: Point6DTuple[] = [
      [37.7749, -122.4194, 1000, 100, 350, 0],
      [37.7750, -122.4180, 1000, 100, 10, 10],
    ];

    const encoded = encodePolyline(wrappingPoints, 'feet');
    const decoded = decodePolyline(encoded, 'feet');

    expect(decoded[0][4]).toBeCloseTo(350, 4);
    expect(decoded[1][4]).toBeCloseTo(10, 4);
  });

  it('should handle empty input', () => {
    const encoded = encodePolyline([], 'feet');
    expect(encoded).toBe('');

    const decoded = decodePolyline('', 'feet');
    expect(decoded).toEqual([]);
  });

  it('should produce URL-safe output', () => {
    const encoded = encodePolyline(samplePoints, 'feet');
    // All characters should be ASCII printable and URL-safe
    expect(encoded).toMatch(/^[?-~]*$/);
  });
});
