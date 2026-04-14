import { Point6DTuple, Units } from './types';
import { courseDelta, FT_TO_M } from './utils';

// Scaling factors for encoding precision
const LAT_LNG_SCALE = 1e6;  // ~0.1m precision
const ALT_SCALE = 1e4;       // 0.0001m
const SPEED_SCALE = 1e5;     // 0.00001 kts
const COURSE_SCALE = 1e5;    // 0.00001 deg
const TIME_SCALE = 1e4;      // 0.0001 s

/**
 * Encode a single signed integer value using variable-length encoding.
 *
 * @param value - The signed integer value to encode
 * 
 * @returns The encoded string
 */
export function encodeValue(value: number): string {
  let v = BigInt(value);

  // Zigzag encode
  v = v >= 0n ? (v << 1n) : (~(v << 1n));

  let encoded = '';

  // Emit bytes until nothing left
  do {
    let byte = v & 0x1fn;
    v >>= 5n;

    if (v !== 0n) {
      byte |= 0x20n;  // continuation if more to come
    }

    encoded += String.fromCharCode(Number(byte + 63n));
  } while (v !== 0n);

  // Edge case: zero value
  if (encoded === '') {
    encoded = '@';  // 0 + 63 = 63 → '@'
  }

  return encoded;
}

/**
 * Decode a single variable-length encoded value.
 * 
 * @param chars - Encoded character sequence
 * 
 * @returns Decoded value and number of characters consumed
 */
function decodeValue(chars: string): [number, number] {
  let index = 0;
  let value = 0n;
  let shift = 0n;

  while (index < chars.length) {
    const byte = BigInt(chars.charCodeAt(index) - 63);
    value |= (byte & 0x1fn) << shift;
    shift += 5n;
    index++;
    if (!(byte & 0x20n)) break;
  }

  let result = (value & 1n) ? ~(value >> 1n) : (value >> 1n);
  return [Number(result), index];   // safe because our deltas are small enough after zigzag
}

/**
 * Extended Google Polyline encoding supporting 6D flight data.
 *
 * Uses differential encoding + variable-length integer + ASCII-safe
 * characters. Course deltas wrap correctly (-180° to +180°).
 * Output is URL-safe and extremely compact.
 *
 * @param points - Array of 6D points: [lat, lng, alt, speed_kts, course_deg, time_s]
 * @param units - 'feet' (default) or 'meters' for altitude
 * @returns Encoded polyline string
 */
export function encodePolyline(points: Point6DTuple[], units: Units = 'feet'): string {
  // Convert altitude to meters if input is in feet
  const normalizedPoints = units === 'feet'
    ? points.map(([lat, lng, alt, speed, course, time]) =>
        [lat, lng, alt * FT_TO_M, speed, course, time] as Point6DTuple)
    : points;

  let encoded = '';
  let lastLat = 0, lastLng = 0, lastAlt = 0, lastSpeed = 0, lastCourse = 0, lastTime = 0;

  for (const [lat, lng, alt, speed, course, time] of normalizedPoints) {
    const dLat = Math.round((lat - lastLat) * LAT_LNG_SCALE);
    const dLng = Math.round((lng - lastLng) * LAT_LNG_SCALE);
    const dAlt = Math.round((alt - lastAlt) * ALT_SCALE);
    const dSpeed = Math.round((speed - lastSpeed) * SPEED_SCALE);
    const dCourse = Math.round(courseDelta(course, lastCourse) * COURSE_SCALE);

    // Optional: add safety clamp if paranoid
    if (Math.abs(dCourse) > 1e10) console.warn("Large dCourse:", dCourse);

    const dTime = Math.round((time - lastTime) * TIME_SCALE);

    encoded += encodeValue(dLat);
    encoded += encodeValue(dLng);
    encoded += encodeValue(dAlt);
    encoded += encodeValue(dSpeed);
    encoded += encodeValue(dCourse);
    encoded += encodeValue(dTime);

    lastLat = lat;
    lastLng = lng;
    lastAlt = alt;
    lastSpeed = speed;
    lastCourse = course;
    lastTime = time;
  }

  return encoded;
}

/**
 * Decode an extended Google Polyline string back to 6D flight points.
 *
 * Reverses the differential encoding, accumulating deltas to absolutes.
 * Handles course wrapping and unit-specific altitude scaling.
 *
 * @param encoded - The encoded polyline string
 * @param units - 'feet' (default) or 'meters' for output altitude units
 * @returns Array of 6D points: [lat, lng, alt, speed_kts, course_deg, time_s]
 */
export function decodePolyline(encoded: string, units: Units = 'feet'): Point6DTuple[] {
  const points: Point6DTuple[] = [];
  let index = 0;
  let lat = 0, lng = 0, alt = 0, speed = 0, course = 0, time = 0;

  while (index < encoded.length) {
    let consumed: number;

    [lat, consumed] = (() => {
      const [delta, c] = decodeValue(encoded.slice(index));
      return [lat + delta / LAT_LNG_SCALE, c];
    })();
    index += consumed;

    [lng, consumed] = (() => {
      const [delta, c] = decodeValue(encoded.slice(index));
      return [lng + delta / LAT_LNG_SCALE, c];
    })();
    index += consumed;

    [alt, consumed] = (() => {
      const [delta, c] = decodeValue(encoded.slice(index));
      return [alt + delta / ALT_SCALE, c];
    })();
    index += consumed;

    [speed, consumed] = (() => {
      const [delta, c] = decodeValue(encoded.slice(index));
      return [speed + delta / SPEED_SCALE, c];
    })();
    index += consumed;

    [course, consumed] = (() => {
      const [delta, c] = decodeValue(encoded.slice(index));
      return [(course + delta / COURSE_SCALE) % 360, c];
    })();
    index += consumed;
    // Ensure course is positive
    if (course < 0) course += 360;

    [time, consumed] = (() => {
      const [delta, c] = decodeValue(encoded.slice(index));
      return [time + delta / TIME_SCALE, c];
    })();
    index += consumed;

    points.push([lat, lng, alt, speed, course, time]);
  }

  // Convert altitude back to feet if requested
  if (units === 'feet') {
    return points.map(([lat, lng, alt, speed, course, time]) =>
      [lat, lng, alt / FT_TO_M, speed, course, time] as Point6DTuple);
  }

  return points;
}
