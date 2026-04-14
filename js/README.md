# AeroSquash (JavaScript / TypeScript)

JavaScript/TypeScript port of AeroSquash: Kinematic Douglas-Peucker simplification plus extended polyline encoding for 6D flight trajectory data. Produces byte-identical output against the Python reference implementation (within the tolerances in `spec/format.md`).

## Installation

Via npm (planned):

```bash
npm install aerosquash-js
```

From source:

```bash
cd js
npm install
npm run build
```

Requires Node.js ≥ 18 or any modern browser with `DOMParser`.

## Usage

```typescript
import {
  kinematicDP,
  encodePolyline,
  decodePolyline,
  kmlToPoints,
  type Point6DTuple,
} from 'aerosquash-js';

// Sample 6D flight data: [lat, lng, alt, speed, course, time]
const flightData: Point6DTuple[] = [
  [36.349687, -94.222223, 371.9, 0.0, 0.0, 0.0],
  [36.349352, -94.22082, 395.3, 5.955, 180.0, 233.29],
  // ... more points
];

// Simplify via Kinematic Douglas-Peucker (epsilon in feet, or meters if units: 'meters')
const simplified = kinematicDP(flightData, 20, { units: 'feet' });
console.log('Simplified count:', simplified.length);

// kinematicDP returns Point6D[] objects; convert to tuples for encoding
const simplifiedTuples: Point6DTuple[] = simplified.map(p => [
  p.lat, p.lng, p.alt, p.speed, p.course, p.time,
]);

const encoded = encodePolyline(simplifiedTuples, 'feet');
console.log('Encoded:', encoded);

const decoded = decodePolyline(encoded, 'feet');
```

Parse a KML file:

```typescript
import fs from 'fs';
import { kmlToPoints } from 'aerosquash-js';

const kmlContent = fs.readFileSync('flight.kml', 'utf-8');
// Signature: kmlToPoints(kmlInput, uniformIntervalS = 5.0, units = 'meters')
const points = kmlToPoints(kmlContent, 5.0, 'feet');
```

## Examples

### `examples/run-kml-parser.ts`

CLI helper that reads a KML file (default: `flight.kml`), converts it to
`Point6DTuple[]` using `kmlToPoints`, and writes JSON to disk.

```bash
cd js
npx tsx examples/run-kml-parser.ts path/to/flight.kml path/to/kml-points.json
```

### `examples/run-kinematic-dp.ts`

Runs the Kinematic Douglas-Peucker pass against the 49-point
`flight-pattern-eps1000` fixture, encodes, decodes, and prints the comparison
result.

```bash
cd js
npx tsx examples/run-kinematic-dp.ts
```

## Running Tests

```bash
cd js
npm install
npm test
```

Runs 55 tests across 5 suites: polyline round-trip (feet/meters, course wrap,
URL-safe output), KML parser (gx:Track, LineString, unit conversion, error
handling, haversine/bearing sanity), KML writer + round-trip (feet/meters,
referenceTime, XML escaping), kinematic Douglas-Peucker invariants and edge
cases, and golden vectors verified against the Python reference (2466-point
dataset at ε = 10 / 50 / 150 ft).

## Notes

- Node.js does not provide `DOMParser` by default. The KML parser falls back
  to `@xmldom/xmldom` when it cannot find a global `DOMParser`, so the same
  code runs in both Node and the browser.
- The KML parser seeds the first point's speed/course with the cross-port
  placeholder `(0.20 kt, 0.0°)` so Python, JS, and Swift produce byte-identical
  encoded output for the same input.
- `kinematicDP` returns `Point6D[]` objects; the polyline codec operates on
  `Point6DTuple[]`. Convert with `.map(p => [p.lat, p.lng, p.alt, p.speed, p.course, p.time])`.

## Types

### `Point6D`

Object representation of a 6D point:

```typescript
interface Point6D {
  lat: number;     // decimal degrees
  lng: number;     // decimal degrees
  alt: number;     // feet or meters (depending on units)
  speed: number;   // knots
  course: number;  // degrees [0, 360)
  time: number;    // seconds (usually relative)
}
```

### `Point6DTuple`

Tuple representation: `[lat, lng, alt, speed, course, time]`

```typescript
type Point6DTuple = [number, number, number, number, number, number];
```

### `Units`

```typescript
type Units = 'feet' | 'meters';
```

## API

### `kinematicDP(points, epsilon, options?)`

Simplifies a trajectory using the Kinematic Douglas-Peucker algorithm.

- **points**: `Point6D[] | Point6DTuple[]` — Input trajectory
- **epsilon**: `number` — Tolerance distance (in feet or meters)
- **options**:
  - **minSpeedChange**: `number` — Speed threshold (kt) for kinematic weighting (default: `5`)
  - **minCourseChange**: `number` — Course threshold (°) for kinematic weighting (default: `10`)
  - **units**: `'feet' | 'meters'` — Unit system (default: `'feet'`)
- **Returns**: `Point6D[]` — Simplified trajectory

### `encodePolyline(points, units?)`

Encodes a trajectory to a URL-safe polyline string.

- **points**: `Point6DTuple[]`
- **units**: `'feet' | 'meters'` — Unit system (default: `'feet'`)
- **Returns**: `string`

### `decodePolyline(encoded, units?)`

Decodes a polyline string back to trajectory tuples.

- **encoded**: `string`
- **units**: `'feet' | 'meters'`
- **Returns**: `Point6DTuple[]`

### `pointsToKML(points, options?)`

Serializes 6D points to a KML string with a single `gx:Track` placemark.
Inverse of `kmlToPoints` for position/altitude/time — speed and course
aren't standard KML fields, so they're dropped on write and re-derived on
re-import via haversine and initial-bearing.

- **points**: `Point6DTuple[] | Point6D[]`
- **options**:
  - **units**: `'feet' | 'meters'` — Altitude units of the input points (default: `'feet'`). KML body is always in meters per spec.
  - **referenceTime**: `Date | number` — Absolute time for the first point; each `<when>` becomes `referenceTime + t_seconds` (default: `new Date()`).
  - **name**, **description**, **placemarkName**: `string` — KML metadata.
- **Returns**: `string` — Complete KML document.

### `kmlToPoints(kmlInput, uniformIntervalS?, units?)`

Parses KML content into `[lat, lng, alt, speed_kts, course_deg, rel_time_s]`.
Prefers `gx:Track` (timestamped); falls back to `LineString` coordinates with
an assumed uniform interval.

- **kmlInput**: `string` — KML XML content
- **uniformIntervalS**: `number` — Fallback time step in seconds (default: `5.0`)
- **units**: `'feet' | 'meters'` — Output altitude units (default: `'meters'`)
- **Returns**: `Point6DTuple[]`

### `compareSimplifiedDecoded(simplified, decoded, options?)`

Compares two `Point6DTuple[]` arrays with per-field tolerances.

- **simplified**: `Point6DTuple[]`
- **decoded**: `Point6DTuple[]`
- **options**:
  - **tolerances**: `{ lat?, lng?, alt?, speed?, course?, time? }`
  - **maxMismatches**: `number` (default: `5`)
- **Returns**: `{ ok, lengthMatch, lengths, maxAbsDiffs, mismatches }`

### `haversine(lat1, lon1, lat2, lon2)`

Great-circle distance between two points in meters.

### `initialBearing(lat1, lon1, lat2, lon2)`

Forward azimuth from point 1 to point 2 in degrees `[0, 360)`.

### `encodeValue(value)`

Encodes a signed integer using the polyline variable-length (zigzag) encoding.

- **value**: `number`
- **Returns**: `string`

## Cross-port Compatibility

See the root [`README.md`](../README.md), [`spec/format.md`](../spec/format.md),
and [`spec/compliance.md`](../spec/compliance.md) for the wire format, scaling
factors, and the compliance checklist that all ports must satisfy.
