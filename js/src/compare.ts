import { Point6DTuple } from './types';

export interface Tolerances {
  lat?: number;
  lng?: number;
  alt?: number;
  speed?: number;
  course?: number;
  time?: number;
}

export interface Mismatch {
  index: number;
  field: string;
  simplified: number;
  decoded: number;
  diff: number;
}

export interface CompareResult {
  ok: boolean;
  lengthMatch: boolean;
  lengths: [number, number];
  maxAbsDiffs: Record<string, number>;
  mismatches: Mismatch[];
}

// Fields in the 6D point tuple
const FIELDS = ['lat', 'lng', 'alt', 'speed', 'course', 'time'] as const;

/**
 * Compute the difference between two course angles.
 *
 * @param a - The first course angle
 * @param b - The second course angle
 * 
 * @returns The difference in degrees
 */
function courseDiff(a: number, b: number): number {
  const delta = Math.abs(a - b) % 360;
  return Math.min(delta, 360 - delta);
}

/**
 * Compare simplified vs decoded 6D points with per-field tolerances.
 *
 * @param simplified - The simplified array of 6D points
 * @param decoded - The decoded array of 6D points
 * @param options - Optional parameters
 *   - tolerances: Per-field tolerances for lat, lng, alt, speed, course, time
 *   - maxMismatches: Maximum number of mismatches to record (default: 5)
 *
 * @returns A result object with ok flag, length check, max diffs, and sample mismatches.
 */
export function compareSimplifiedDecoded(
  simplified: Point6DTuple[],
  decoded: Point6DTuple[],
  options?: {
    tolerances?: Tolerances;
    maxMismatches?: number;
  }
): CompareResult {
  const defaultTolerances: Required<Tolerances> = {
    lat: 1e-5,
    lng: 1e-5,
    alt: 1e-2,
    speed: 1e-4,
    course: 1e-3,
    time: 1e-4,
  };

  const tolerances: Required<Tolerances> = {
    ...defaultTolerances,
    ...options?.tolerances,
  };

  const maxMismatches = options?.maxMismatches ?? 5;

  const lengthMatch = simplified.length === decoded.length;
  const maxAbsDiffs: Record<string, number> = {};
  for (const field of FIELDS) {
    maxAbsDiffs[field] = 0;
  }
  const mismatches: Mismatch[] = [];

  const minLength = Math.min(simplified.length, decoded.length);
  for (let idx = 0; idx < minLength; idx++) {
    const sPoint = simplified[idx];
    const dPoint = decoded[idx];

    for (let fieldIdx = 0; fieldIdx < FIELDS.length; fieldIdx++) {
      const field = FIELDS[fieldIdx];
      const sVal = sPoint[fieldIdx];
      const dVal = dPoint[fieldIdx];

      const diff = field === 'course' ? courseDiff(sVal, dVal) : Math.abs(sVal - dVal);

      if (diff > maxAbsDiffs[field]) {
        maxAbsDiffs[field] = diff;
      }

      if (diff > tolerances[field] && mismatches.length < maxMismatches) {
        mismatches.push({
          index: idx,
          field,
          simplified: sVal,
          decoded: dVal,
          diff,
        });
      }
    }
  }

  const ok = lengthMatch && mismatches.length === 0;

  return {
    ok,
    lengthMatch,
    lengths: [simplified.length, decoded.length],
    maxAbsDiffs,
    mismatches,
  };
}
