# Port Compliance Checklist

Every port must satisfy all items below. A port is compliant when its own test
suite provides evidence for each one; the third column cites the specific
tests (or mechanism) that demonstrate it.

- [x] **Uses the same kinematic_dp logic** (weighted perpendicular distance in
  3D with local lat/lng meter scaling) — Python `kinematic_dp.py`, JS
  `kinematic-dp.ts`, Swift `KinematicDP.swift` all use identical recursion
  with the same kinematic weight formula.
- [x] **Same epsilon interpretation** (converted to meters internally before
  recursion) — verified by JS test `is unit-consistent between feet and
  meters`, Python `test_units_conversion_consistency`, Swift
  `testFeetVsMeters`.
- [x] **Identical scaling factors** (see `format.md`) — proven by golden
  vectors: JS and Python produce identical simplified-point counts (659, 267,
  166, 128) and identical encoded-string lengths (1149, 2940, 3678) on the
  2466- and 131-point datasets.
- [x] **Correct course delta wrapping** (-180..+180) — JS
  `should handle course wrapping correctly`, Swift
  `testCourseWrapping1to359` / `testCourseWrapping359to1`, Python
  covered via `test_polyline_codec.py` wrap cases.
- [x] **Round-trip passes shared test vectors within tolerances** —
  every port has a round-trip test on the 49-point
  `flight_pattern_eps1000m` fixture; JS additionally round-trips the
  full 2466-point dataset.
- [x] **`compare_simplified_decoded` returns ok=True on golden files** —
  JS `matches golden vector with tolerances`, Swift `testGoldenTinyFlightRoundTrip`,
  Python `test_golden_vectors.py`.
- [x] **Handles empty input, single point, two points gracefully** —
  JS `kinematicDP — edge cases` (3 tests), Python `test_edge_cases.py`,
  Swift `testEmptyInput` / `testSinglePoint` / `testTwoPoints`.

## Updating This File

When a new port is added, re-run every box against that port's test suite and
cite the tests that demonstrate compliance. Don't tick a box you haven't
personally watched pass — an unticked box is cheap; a lie is expensive.
