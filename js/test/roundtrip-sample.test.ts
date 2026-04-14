import { encodePolyline, decodePolyline } from '../src/polyline';
import { sampleDatasetEps1000 } from './golden/flight-pattern-eps1000';
import { Units, Point6DTuple } from '../src/types';

describe('polyline round-trip — sample dataset (49 points)', () => {
  const cases: { units: Units; prec: { alt: number; speed: number; course: number; time: number } }[] = [
    { units: 'feet',   prec: { alt: 2, speed: 4, course: 4, time: 3 } },
    { units: 'meters', prec: { alt: 3, speed: 4, course: 4, time: 3 } },
  ];

  test.each(cases)('round-trip $units', ({ units, prec }) => {
    const original: Point6DTuple[] = sampleDatasetEps1000.map(([lat, lng, alt, speed, course, time]) => 
      [lat, lng, alt, speed, course, time]
    );

    const encoded = encodePolyline(original, units);
    const decoded = decodePolyline(encoded, units);

    expect(decoded.length).toBe(original.length);

    for (let i = 0; i < original.length; i++) {
      expect(decoded[i][0]).toBeCloseTo(original[i][0], 5); // lat
      expect(decoded[i][1]).toBeCloseTo(original[i][1], 5); // lng
      expect(decoded[i][2]).toBeCloseTo(original[i][2], prec.alt);
      expect(decoded[i][3]).toBeCloseTo(original[i][3], prec.speed);
      expect(decoded[i][4]).toBeCloseTo(original[i][4], prec.course);
      expect(decoded[i][5]).toBeCloseTo(original[i][5], prec.time);
    }

    // Bonus: log compression ratio
    console.log(`Encoded length (${units}): ${encoded.length} chars for ${original.length} points`);
  });
});