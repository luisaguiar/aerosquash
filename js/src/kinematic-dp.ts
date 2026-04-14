import { Point6D, Units, Point6DTuple } from './types';
import { toMeters, metersPerDegreeLat, metersPerDegreeLng } from './utils';
import { FT_TO_M } from './utils';

/**
 * Compute the 3D perpendicular distance from a point to a line segment.
 * Uses local lat/lng meter scaling and converts altitude to meters.
 * 
 * @param pt - The point to measure from
 * @param start - The start point of the line segment
 * @param end - The end point of the line segment
 * @param units - The units of altitude ('feet' or 'meters')
 * 
 * @returns The perpendicular distance in meters
 */
function perpendicularDistance(
  pt: Point6D,
  start: Point6D,
  end: Point6D,
  units: Units
): number {
  const lat0 = start.lat;
  const scaleLat = metersPerDegreeLat(lat0);
  const scaleLng = metersPerDegreeLng(lat0);

  const dx = (end.lat - start.lat) * scaleLat;
  const dy = (end.lng - start.lng) * scaleLng;
  const dz = toMeters(end.alt, units) - toMeters(start.alt, units);

  const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (length === 0) return 0;

  const px = (pt.lat - start.lat) * scaleLat;
  const py = (pt.lng - start.lng) * scaleLng;
  const pz = toMeters(pt.alt, units) - toMeters(start.alt, units);

  let t = (px * dx + py * dy + pz * dz) / (length * length);
  t = Math.max(0, Math.min(1, t));

  const proj_x = t * dx;
  const proj_y = t * dy;
  const proj_z = t * dz;

  const dist = Math.sqrt(
    (px - proj_x) ** 2 + (py - proj_y) ** 2 + (pz - proj_z) ** 2
  );
  return dist;
}

/**
 * Derive a weight based on speed and course deltas relative to the previous point.
 * 
 * @param pt - The current point
 * @param prev - The previous point
 * 
 * @returns The kinematic weight
 */
function kinematicWeight(pt: Point6D, prev: Point6D): number {
  const minSpeedChange = 5;   // kt
  const minCourseChange = 10; // deg

  const speedDelta = Math.abs(pt.speed - prev.speed);
  let courseDelta = Math.abs(pt.course - prev.course) % 360;
  courseDelta = Math.min(courseDelta, 360 - courseDelta);

  return 1 + speedDelta / minSpeedChange + courseDelta / minCourseChange;
}

/**
 * Recursively compute interior indices for the kinematic Douglas-Peucker pass.
 * 
 * @param points - The array of 6D points
 * @param startIdx - The start index of the segment
 * @param endIdx - The end index of the segment
 * @param epsilonM - The epsilon threshold in meters
 * @param units - The units of altitude ('feet' or 'meters')
 * 
 * @returns An array of interior indices to keep
 */
function recurse(
  points: Point6D[],
  startIdx: number,
  endIdx: number,
  epsilonM: number,
  units: Units
): number[] {
  if (endIdx <= startIdx + 1) return [];

  let maxDist = 0;
  let maxIdx = -1;

  for (let i = startIdx + 1; i < endIdx; i++) {
    const dist = perpendicularDistance(points[i], points[startIdx], points[endIdx], units);
    const weighted = dist * kinematicWeight(points[i], points[startIdx]);
    if (weighted > maxDist) {
      maxDist = weighted;
      maxIdx = i;
    }
  }

  if (maxDist <= epsilonM) return [];

  const left = recurse(points, startIdx, maxIdx, epsilonM, units);
  const right = recurse(points, maxIdx, endIdx, epsilonM, units);

  return [...left, maxIdx, ...right];
}

/**
 * Simplify a polyline with kinematic weighting using a Douglas-Peucker variant.
 * 
 * @param points - The array of 6D points or tuples
 * @param epsilon - The epsilon threshold
 * @param options - Optional parameters
 *   - minSpeedChange: Minimum speed change for weighting (default: 5 kt)
 *   - minCourseChange: Minimum course change for weighting (default: 10°)
 *   - units: 'feet' (default) or 'meters' for altitude units
 * 
 * @returns The simplified array of 6D points
 */
export function kinematicDP(
  points: Point6D[] | Point6DTuple[],
  epsilon: number,
  options: { minSpeedChange?: number; minCourseChange?: number; units?: Units } = {}
): Point6D[] {
  const { units = 'feet' } = options;

  // Normalize to Point6D objects
  const pts: Point6D[] = points.map(p =>
    Array.isArray(p) ? { lat: p[0], lng: p[1], alt: p[2], speed: p[3], course: p[4], time: p[5] } : p
  );

  if (pts.length <= 2) return pts;

  const epsilonM = units === 'feet' ? epsilon * FT_TO_M : epsilon;

  const interior = recurse(pts, 0, pts.length - 1, epsilonM, units);
  const indices = [0, ...interior, pts.length - 1];
  const uniqueIndices = [...new Set(indices)].sort((a, b) => a - b);

  return uniqueIndices.map(i => pts[i]);
}
