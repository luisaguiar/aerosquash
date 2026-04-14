# AeroSquash – Aviation Trajectory Compressor

Lightweight, aviation-focused library that simplifies and compresses flight paths (lat/lng/alt/speed/course/time) while preserving kinematic features like turns and climbs.

**Motto:** Compress flight paths hard — lose almost nothing important.

Perfect for flight tracking apps, EFBs, debrief tools, and offline storage.

## Why AeroSquash?

Aviation trajectories, such as those from flight logs or GPS tracks (e.g., in KML format), often contain thousands of points capturing every minor fluctuation. This leads to bloated data sizes, making storage, transmission, and processing inefficient—especially in bandwidth-constrained environments like mobile apps or embedded avionics.

Traditional compression methods like the standard Douglas-Peucker (DP) algorithm simplify paths based solely on spatial deviation (perpendicular distance). While effective for simple lines, DP falls short in aviation because it often discards critical points during maneuvers: sharp turns, speed changes, climbs, or descents. For example, a tight traffic pattern or holding loop might get overly simplified, losing the kinematic essence of the flight (e.g., where the pilot banked or accelerated).

AeroSquash addresses this with a **kinematic-aware Douglas-Peucker** variant. It weights points not just by geometry but also by changes in speed and course, ensuring maneuvers are preserved. The name "AeroSquash" combines "aero" (aviation) with "squash" (compress aggressively), reflecting its goal to squeeze data without losing flight dynamics.

## How It Works

1. **Parsing Input:** Start with raw trajectories (e.g., from KML files) converted to 6D points: (latitude, longitude, altitude, speed in knots, course in degrees, relative time in seconds).

2. **Kinematic Douglas-Peucker Simplification:**
   - Recursively subdivides the path, calculating perpendicular distances in 3D (lat/lng/alt, scaled to meters for consistency).
   - Applies a **kinematic weight** to boost retention for points with significant speed changes (>5 knots) or course changes (>10 degrees).
   - Tunable epsilon (ε) controls the trade-off: smaller ε for more detail, larger for aggressive compression (e.g., 20 meters for patterns, 100+ for enroute).

3. **Extended Polyline Encoding:**
   - Encodes the simplified 6D points into a compact, URL-safe string using differential values and variable-length integers.
   - Supports wrapping for course deltas and high-precision scaling (e.g., 0.00001° for lat/lng, 0.0001m for alt).
   - Round-trip decoding restores points with negligible floating-point errors (<< GPS accuracy).

This results in 10-50x compression ratios for typical flights, while keeping decoded data suitable for mapping, analysis, or replay.

## Features
- Kinematic Douglas-Peucker (preserves maneuvers)
- Extended Google Polyline encoding (6D, compact string)
- Tunable tolerance (ε) for precision vs. size
- Ready for KML import, map visualization, batch compression
- Cross-platform: Python (reference), JavaScript/TypeScript, and Swift ports available
- Units support: feet or meters for altitude
- Visualization helpers: Folium/Plotly for interactive maps and profiles

## KML Parser

The `kml_to_points` function parses aviation flight paths stored in **KML** format (common in tools like Google Earth, ForeFlight exports, flight loggers, and many GPS/GPX-to-KML converters) and converts them into a clean, uniform list of 6D points:

```text
(lat, lng, altitude, speed_kts, course_deg, rel_time_s)
```

### What it does

- Supports both gx:Track (with timestamps) and simple LineString (no timestamps) elements — the two most common KML flight path representations.
- When timestamps are present → computes accurate relative time, ground speed (knots), and initial course (bearing) between consecutive points.
- When no timestamps → assumes a uniform time interval (default: 5 seconds) to enable speed & course estimation.
- Altitude is read directly from KML (usually in meters) and can be returned in meters or converted to feet.
- Uses haversine for distance and proper bearing calculation — aviation-accurate, not just flat-Earth approximations.
- Output is ready to feed directly into kinematic_dp for simplification or encode_polyline for compression.

This parser acts as the most common entry point for real-world flight data into AeroSquash.

## Installation

### Python
Install via PyPI (reference implementation):
```bash
pip install aerosquash
```

Or from source:
```bash
git clone https://github.com/luisaguiar/aerosquash.git
cd aerosquash/reference
pip install -e ".[dev]"
```

### JavaScript/TypeScript
Install via npm (future; currently from source):
```bash
npm install aerosquash-js  # TBD
```

Or clone and use from `js/src/`:
```ts
import { kinematicDP, encodePolyline } from './aerosquash/js/src';
```

### Swift
Add the package via Swift Package Manager in your `Package.swift`:
```swift
dependencies: [
    .package(path: "../aerosquash/swift")  // local
    // or .package(url: "https://github.com/luisaguiar/aerosquash.git", from: "0.1.0")
]
```

Then add `"AeroSquash"` as a dependency of your target.

## Quick Start

### Python
```python
from aerosquash import kinematic_dp, encode_polyline, kml_to_points

points = kml_to_points("flight.kml")
simplified = kinematic_dp(points, epsilon=20)  # meters
encoded = encode_polyline(simplified)
print(encoded)  # "_ocsF~btbM..."
```

### JavaScript/TypeScript
```ts
import { kinematicDP, encodePolyline } from './src';  // Adjust path
import { sampleDatasetEps1000 } from './test/golden/flight-pattern-eps1000';

const simplified = kinematicDP(sampleDatasetEps1000, 32, { units: 'feet' });
const simplifiedTuples = simplified.map(p => [p.lat, p.lng, p.alt, p.speed, p.course, p.time]);
const encoded = encodePolyline(simplifiedTuples, 'feet');
console.log(encoded);
```

### Swift
```swift
import AeroSquash

let points = [
    Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 50, course: 0, time: 0),
    Point6D(lat: 37.001, lng: -122.001, alt: 1010, speed: 52, course: 5, time: 1),
    Point6D(lat: 37.002, lng: -122.002, alt: 1020, speed: 54, course: 10, time: 2),
]

let simplified = kinematicDP(points, epsilon: 20)  // feet
let encoded = encodePolyline(simplified)            // compact string
let decoded = decodePolyline(encoded)               // round-trip back
```

## Example Usage

### Python: Parse KML
```python
from aerosquash import kml_to_points

points = kml_to_points("flight.kml")  # from file
# or points = kml_to_points(kml_string)
```

Run the helper script directly:
```bash
cd reference
python examples/run_kml_parser.py flight.kml
```

Run the kinematic simplification demo:
```bash
cd reference
python examples/run_kinematic_dp.py
```

### JavaScript: Parse KML and Simplify
```ts
import { kmlToPoints, kinematicDP } from './src';
import fs from 'fs';

const kmlContent = fs.readFileSync('flight.kml', 'utf-8');
// Signature: kmlToPoints(kmlInput, uniformIntervalS = 5.0, units = 'meters')
const points = kmlToPoints(kmlContent, 5.0, 'feet');
const simplified = kinematicDP(points, 20, { units: 'feet' });
```

Run the TS helper script:
```bash
cd js
npx tsx examples/run-kml-parser.ts flight.kml
```

### Swift: Parse KML and Simplify
```swift
import AeroSquash

let kmlString = try String(contentsOfFile: "flight.kml", encoding: .utf8)
let points = kmlToPoints(kmlString)                         // [Point6D] with alt in meters
let simplified = kinematicDP(points, epsilon: 20, units: .meters)
let encoded = encodePolyline(simplified, units: .meters)
print(encoded)
```

Decode and compare round-trip:
```swift
let decoded = decodePolyline(encoded, units: .meters)
let result = compareSimplifiedDecoded(simplified, decoded)
print(result.ok)  // true
```

## Visualization
Use the provided `playback.py` for Folium/Plotly maps with timestamped playback and synced altitude/speed profiles:
```bash
python playback.py
```
Opens `flight_map_with_profile.html` in your browser.

## Interactive Demo

The [`demo/`](demo/) folder ships a self-contained browser playground: drop a KML file, move the epsilon slider, and watch the simplified polyline, altitude and speed profiles, and compression stats update live. One-click download converts the polyline back to a KML (positions and timestamps round-trip; speed/course are re-derived on re-import via haversine/bearing). Runs entirely client-side using the same JS bundle the library publishes.

Open `demo/index.html` directly in a browser — drag-drop works from `file://`, and the "Load sample flight" button falls back to a synthetic 120-point track when `fetch` is blocked by the `file://` origin. For the full 2466-point sample flight, serve the folder over HTTP:

```bash
python3 -m http.server --directory . 8787
# open http://localhost:8787/demo/
```

To regenerate the bundle after editing `js/src/`:

```bash
cd js && npm run build:browser
```

## Known Limitations: Rounding in Encoding/Decoding

The encoding/decoding process uses scaling and integer conversion for compactness, which introduces minor rounding errors (e.g., 1e-5 for lat/lng, <0.001 for alt in feet). These are negligible for aviation use (e.g., << GPS accuracy) but may appear in direct comparisons. Adjust tolerances in comparisons accordingly; decoded data is functionally identical for mapping or analysis.

## Running Tests

### Python
Create a virtual environment, install dev dependencies, and run pytest:
```bash
python3 -m venv reference/.venv
source reference/.venv/bin/activate
python -m pip install -e "reference[dev]"
PYTHONPATH=reference/src pytest reference/tests
```
This runs 37 tests across 8 suites: polyline codec, kinematic DP invariants and edge cases, KML parser, golden vectors, 6D property tests, hypothesis-based property tests, and tolerance checks. See [`reference/README.md`](reference/README.md) for details.

### JavaScript
Run from the `js/` directory:
```bash
cd js
npm install
npm test
```
This runs 55 tests across 5 suites: polyline round-trip (feet/meters, course wrap, URL-safe output), KML parser (gx:Track, LineString, unit conversion, error handling, haversine/bearing sanity), KML writer + round-trip (feet/meters, referenceTime, XML escaping), kinematic Douglas-Peucker invariants and edge cases, and golden vectors verified against the Python reference (2466-point dataset at ε=10/50/150 ft). See [`js/README.md`](js/README.md) for details.

### Swift
Run from the `swift/` directory:
```bash
cd swift
swift test
```
This runs 38 tests covering polyline round-trip, kinematic DP edge cases, golden vector matching, KML parsing, and 6D property invariants. See [`swift/README.md`](swift/README.md) for details.

## Documentation

| File | What it covers |
|---|---|
| [`reference/README.md`](reference/README.md) | Python reference implementation — install, API, tests |
| [`js/README.md`](js/README.md) | JavaScript/TypeScript port — install, API, tests |
| [`swift/README.md`](swift/README.md) | Swift port — install, API, tests |
| [`spec/format.md`](spec/format.md) | Wire format spec: scaling factors, delta rules, ordering |
| [`spec/compliance.md`](spec/compliance.md) | Checklist every port must satisfy |
| [`spec/test_vectors/`](spec/test_vectors/) | Shared golden datasets (2466, 131, 49 points) |
| [`shared-tests/README.md`](shared-tests/README.md) | Language-agnostic verification drivers |
| [`Benchmark.md`](Benchmark.md) | Compression-ratio benchmarks on the 2466-point dataset |
| [`demo/`](demo/) | Browser playground: drop a KML, tune ε, see the compressed flight live |

## Cross-port Compatibility

All ports target byte-identical encoded output for the same input (within the
floating-point tolerances in [`spec/format.md`](spec/format.md)). The JS and
Swift test suites verify this directly against the Python reference:

- JS: golden-vector assertions on simplified-point counts and encoded-string
  length for the 2466-point `flight_pattern_dataset` at ε = 10 / 50 / 150 ft.
- Swift: golden-vector assertions on the shared 49-point fixture (same data
  as `js/test/golden/flight-pattern-eps1000.ts`).

The KML parser seeds the first point's speed/course with the cross-port
placeholder `(0.20 kt, 0.0°)` in all three ports so the encoded output is
identical for the same KML input.

## Contributing
See [`spec/compliance.md`](spec/compliance.md) for the port compliance checklist and [`spec/test_vectors/`](spec/test_vectors/) for golden datasets. Pull requests welcome for ports, benchmarks, or features.

## License
MIT – See LICENSE file.