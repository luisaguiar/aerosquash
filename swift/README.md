# AeroSquash (Swift)

Swift port of AeroSquash: Kinematic Douglas-Peucker simplification plus extended polyline encoding for 6D flight trajectory data. Produces byte-identical output against the Python reference implementation (within the tolerances in `spec/format.md`).

## Installation

Add the package via Swift Package Manager in your `Package.swift`:

```swift
dependencies: [
    .package(path: "../aerosquash/swift")  // local
    // or .package(url: "https://github.com/luisaguiar/aerosquash.git", from: "0.1.0")
]
```

Then add `"AeroSquash"` as a dependency of your target:

```swift
.target(name: "YourTarget", dependencies: ["AeroSquash"]),
```

Requires Swift 5.9+, iOS 16+, or macOS 13+.

## Usage

```swift
import AeroSquash

// Sample 6D flight data: (lat, lng, alt_ft, speed_kts, course_deg, time_s)
let flightData: [Point6D] = [
    Point6D(lat: 36.349687, lng: -94.222223, alt: 371.9, speed: 0.0, course: 0.0, time: 0.0),
    Point6D(lat: 36.349352, lng: -94.220820, alt: 395.3, speed: 5.955, course: 180.0, time: 233.29),
    // ... more points
]

// Simplify via Kinematic Douglas-Peucker (epsilon in feet, or meters if units: .meters)
let simplified = kinematicDP(flightData, epsilon: 20, units: .feet)
print("Simplified count:", simplified.count)

let encoded = encodePolyline(simplified, units: .feet)
print("Encoded:", encoded)

let decoded = decodePolyline(encoded, units: .feet)
```

Parse a KML file:

```swift
import AeroSquash

let kmlString = try String(contentsOfFile: "flight.kml", encoding: .utf8)
let points = kmlToPoints(kmlString)  // [Point6D] with altitude in meters
```

## Examples

### `Examples/RunKinematicDP`

Runs the Kinematic Douglas-Peucker pass against the 49-point
`sampleDatasetEps1000` fixture (same data as `js/test/golden/flight-pattern-eps1000.ts`),
encodes, decodes, and prints the comparison result.

```bash
cd swift
swift run RunKinematicDP
```

### `Examples/RunKMLParser`

CLI helper that reads a KML file, converts it to `[Point6D]` using
`kmlToPoints`, and writes JSON to disk.

```bash
cd swift
swift run RunKMLParser path/to/flight.kml [output.json]
```

## Running Tests

```bash
cd swift
swift test
```

Runs 38 tests covering polyline round-trip, kinematic DP edge cases, golden
vector matching (byte-exact against the Python reference, including the
49-point `flight-pattern-eps1000` dataset), KML parsing, and 6D property
invariants.

## Notes

- The KML parser seeds the first point's speed/course with the cross-port
  placeholder `(0.20 kt, 0.0°)` so Python, JS, and Swift produce byte-identical
  encoded output for the same input.
- Altitude is returned in meters by default from `kmlToPoints` (matches the
  Python reference); pass through `units: .feet` to `kinematicDP` /
  `encodePolyline` if you prefer feet end-to-end.
- `Point6D` conforms to `Equatable` and `Sendable` for use across actors and
  in test assertions.

## Types

### `Point6D`

Struct representation of a 6D flight point:

```swift
public struct Point6D: Equatable, Sendable {
    public var lat: Double      // decimal degrees
    public var lng: Double      // decimal degrees
    public var alt: Double      // feet or meters (depending on units)
    public var speed: Double    // knots
    public var course: Double   // degrees [0, 360)
    public var time: Double     // seconds (usually relative)
}
```

### `Units`

```swift
public enum Units: String, Sendable {
    case feet
    case meters
}
```

## API

### `kinematicDP(_:epsilon:minSpeedChange:minCourseChange:units:)`

Simplifies a trajectory using the Kinematic Douglas-Peucker algorithm.

- **points**: `[Point6D]` — Input trajectory
- **epsilon**: `Double` — Tolerance distance (in feet or meters)
- **minSpeedChange**: `Double` — Speed threshold (kt) for kinematic weighting (default: `5`)
- **minCourseChange**: `Double` — Course threshold (°) for kinematic weighting (default: `10`)
- **units**: `.feet` \| `.meters` — Unit system (default: `.feet`)
- **Returns**: `[Point6D]` — Simplified trajectory

### `encodePolyline(_:units:)`

Encodes a trajectory to a URL-safe polyline string.

- **points**: `[Point6D]`
- **units**: `.feet` \| `.meters` — Unit system (default: `.feet`)
- **Returns**: `String`

### `decodePolyline(_:units:)`

Decodes a polyline string back to trajectory points.

- **encoded**: `String`
- **units**: `.feet` \| `.meters`
- **Returns**: `[Point6D]`

### `kmlToPoints(_:uniformIntervalS:)`

Parses KML content into `[Point6D]` with altitude in meters. Prefers
`gx:Track` (timestamped); falls back to `LineString` with a uniform interval.

- **kmlString**: `String`
- **uniformIntervalS**: `Double` — Fallback time step in seconds (default: `5.0`)
- **Returns**: `[Point6D]`

### `compareSimplifiedDecoded(_:_:tolerances:maxMismatches:)`

Compares two `[Point6D]` arrays with per-field tolerances.

- **simplified / decoded**: `[Point6D]`
- **tolerances**: `Tolerances` — Per-field tolerance values (default: `.default`)
- **maxMismatches**: `Int` (default: `5`)
- **Returns**: `CompareResult` — `{ ok, lengthMatch, lengths, maxAbsDiffs, mismatches }`

### `haversine(lat1:lon1:lat2:lon2:)`

Great-circle distance between two points in meters.

### `initialBearing(lat1:lon1:lat2:lon2:)`

Forward azimuth from point 1 to point 2 in degrees `[0, 360)`.

## Cross-port Compatibility

See the root [`README.md`](../README.md), [`spec/format.md`](../spec/format.md),
and [`spec/compliance.md`](../spec/compliance.md) for the wire format, scaling
factors, and the compliance checklist that all ports must satisfy.
