// js/src/utils.ts
import { Units } from './types';

/**
 * Conversion factor from feet to meters.
 */
export const FT_TO_M = 0.3048;


/**
 * Converts an altitude to meters.
 * 
 * @param alt - altitude value
 * @param units - units of the altitude ('feet' or 'meters')
 * 
 * @returns altitude in meters
 */
export function toMeters(alt: number, units: Units): number {
  return units === 'feet' ? alt * FT_TO_M : alt;
}

/**
 * Converts an altitude from meters to the specified units.
 * 
 * @param altM - altitude in meters
 * @param units - target units ('feet' or 'meters')
 * 
 * @returns altitude in the specified units
 */
export function fromMeters(altM: number, units: Units): number {
  return units === 'feet' ? altM / FT_TO_M : altM;
}

/**
 * Computes the smallest angular difference between two course headings,
 * returning a value in the range [-180, +180] degrees.
 *
 * This function ensures that course changes are represented by the shortest
 * turn direction (left or right), which is critical for correct kinematic
 * weighting and for preserving the intended flight path behavior in
 * simplified trajectories.
 *
 * Why this wrapping logic?
 *   - Aviation courses are circular (0–360°), so a change from 350° to 010°
 *     should be +20° (short right turn), not -340°.
 *   - We force the delta into [-180, +180] so that large turns are never
 *     represented by the long way around.
 *   - Special handling for exactly ±180°: we normalize -180 → +180 to match
 *     the Python reference implementation's behavior (important for exact
 *     encoded string matching across languages).
 *   - The double-modulo trick `((delta % 360) + 360) % 360` ensures correct
 *     positive remainder even when delta is negative (JavaScript's % operator
 *     preserves sign, unlike Python).
 *
 * @param newCourse - The new/true course (degrees, typically [0, 360))
 * @param oldCourse - The previous course (degrees, typically [0, 360))
 * @returns The signed course change in [-180, +180] degrees
 *
 * @example
 * courseDelta(10, 350);    // +20   (short right turn)
 * courseDelta(350, 10);    // -20   (short left turn)
 * courseDelta(0, 180);     // +180  (normalized from -180)
 * courseDelta(180, 0);     // -180
 * courseDelta(5, 355);     // +10
 */
export function courseDelta(newCourse: number, oldCourse: number): number {
  let delta = newCourse - oldCourse;
  
  // Force positive remainder in [0, 360)
  delta = ((delta % 360) + 360) % 360;
  
  // Bring into [-180, +180]
  if (delta > 180) delta -= 360;
  
  return delta;
}
    
/**
 * 
 * @returns The number of meters per degree of latitude
 */
export function metersPerDegreeLat(lat: number): number {
  return 111120; // average
}

/**
 * Computes the approximate distance in meters for a change in longitude
 * at a given latitude.
 * 
 * @param lat - latitude in degrees
 * 
 * @returns The number of meters per degree of longitude at the given latitude
 */
export function metersPerDegreeLng(lat: number): number {
  return 111120 * Math.cos(lat * Math.PI / 180);
}

/**
 * Logs the first position where two strings differ, including the differing characters and surrounding context.
 * If the strings are identical, logs a message indicating so.
 * If they differ only in length, logs the lengths.
 * 
 * @param a - The first string to compare.
 * @param b - The second string to compare.
 */
export function logFirstEncodedDifference(a: string, b: string): void {
  const limit = Math.min(a.length, b.length);
  for (let pos = 0; pos < limit; pos++) {
    if (a[pos] !== b[pos]) {
      console.log(`Position ${pos}: A='${a[pos]}'  B='${b[pos]}'`);
      console.log('A around:', a.substring(Math.max(0, pos - 20), pos + 20));
      console.log('B around:', b.substring(Math.max(0, pos - 20), pos + 20));
      return;
    }
  }
  if (a === b) {
    console.log('Strings are identical!');
    return;
  }
  console.log('No differing character found; lengths differ.');
  console.log(`A length: ${a.length}, B length: ${b.length}`);
}
