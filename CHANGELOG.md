# Changelog

All notable changes to AeroSquash are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] — Initial Release

Initial release of AeroSquash: a kinematic-aware trajectory compressor for
aviation flight paths. Ships with three ports — Python (reference),
JavaScript/TypeScript, and Swift — that produce byte-identical encoded output
for the same input, within the floating-point tolerances in `spec/format.md`.

### Added
- **Kinematic Douglas-Peucker simplification** (`kinematicDP` / `kinematic_dp`)
  — 3D perpendicular distance with local lat/lng meter scaling, weighted by
  speed and course deltas so maneuvers survive aggressive ε values.
- **Extended 6D polyline codec** (`encodePolyline` / `decodePolyline`) —
  differential varint encoding for `(lat, lng, alt, speed, course, time)`,
  URL-safe output, course-delta wrapping.
- **KML parser** (`kmlToPoints` / `kml_to_points`) — supports both
  `gx:Track` (timestamped) and `LineString` fallback, haversine distance and
  initial-bearing derivation, unit conversion (feet/meters).
- **Comparison helper** (`compareSimplifiedDecoded` / `compare_simplified_decoded`)
  — per-field tolerance matching for round-trip verification.
- **KML writer** (JS only for now: `pointsToKML`) — serializes 6D points to
  a `gx:Track` KML. Lat/lng/alt/time round-trip exactly through
  `kmlToPoints`; speed and course are re-derived on re-import via
  haversine and initial-bearing.
- **Sample data and golden fixtures** for the 2466-point
  `flight_pattern_dataset`, 131-point `flight_pattern_eps100m`, and 49-point
  `flight_pattern_eps1000m` datasets. Expected outputs recorded in
  `reference/tests/data/test-results.json`.
- **Cross-port compliance checklist** (`spec/compliance.md`) with every
  box verified against per-port tests.
- **Wire format specification** (`spec/format.md`) documenting scaling
  factors, delta rules, and encoding order.
- **Port READMEs** (`reference/README.md`, `js/README.md`, `swift/README.md`)
  with matching structure: installation, usage, examples, running tests,
  types, API reference, and cross-port notes.
- **Visualization helper** (`playback.py`) — Folium/Plotly map with
  timestamped playback and synchronized altitude/speed profiles.
- **Browser playground** (`demo/index.html`) — static client-side demo that
  parses a dropped KML, runs kinematic Douglas-Peucker and polyline encoding
  on the fly, renders original vs simplified tracks on a Leaflet map with
  HUD (altitude / speed / heading) and compass overlays, dual-axis
  altitude-and-speed profile canvas, and replay controls (play/pause,
  scrub, speed 1×/5×/20×/50×, keyboard, profile hover). Includes one-click
  KML export via the library's `pointsToKML`. Built from the same source
  as the published JS library via `esbuild`.

### Test Coverage
- Python: 37 tests (polyline codec, kinematic DP invariants, KML parser,
  golden vectors, edge cases, hypothesis-based properties, tolerances).
- JS: 46 tests (polyline round-trip, KML parser, DP invariants and edge
  cases, golden vectors vs Python reference on the 2466-point dataset).
- Swift: 38 tests (polyline round-trip, DP edge cases, golden vectors,
  KML parsing, 6D property invariants).

### Notes
- First-point speed/course in `kmlToPoints` is seeded with the cross-port
  placeholder `(0.20 kt, 0.0°)` in all three ports so encoded output is
  byte-identical for the same KML input.
- Altitude is normalized to meters internally per `spec/format.md` before
  encoding; feet input/output is supported via the `units` parameter.

[Unreleased]: https://github.com/luisaguiar/aerosquash/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/luisaguiar/aerosquash/releases/tag/v0.1.0
