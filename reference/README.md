# AeroSquash (Python reference)

Reference implementation of AeroSquash in Python: Kinematic Douglas-Peucker simplification plus extended polyline encoding for 6D flight trajectory data. The JavaScript and Swift ports target byte-identical output against this implementation (within the tolerances in `spec/format.md`).

## Installation

From PyPI (planned):

```bash
pip install aerosquash
```

From source:

```bash
git clone https://github.com/luisaguiar/aerosquash.git
cd aerosquash/reference
pip install -e ".[dev]"
```

Optional extras:

- `aerosquash[viz]` — adds `folium` and `plotly` for the playback helpers.
- `aerosquash[dev]` — pytest, hypothesis, ruff, scipy for running the test suite.

## Usage

```python
from aerosquash import kinematic_dp, encode_polyline, decode_polyline, kml_to_points

# Sample 6D flight data: (lat, lng, alt_ft, speed_kts, course_deg, time_s)
flight_data = [
    (36.349687, -94.222223, 371.9, 0.0, 0.0, 0.0),
    (36.349352, -94.220820, 395.3, 5.955, 180.0, 233.29),
    # ... more points
]

simplified = kinematic_dp(flight_data, epsilon=20, units="feet")
print("Simplified count:", len(simplified))

encoded = encode_polyline(simplified, units="feet")
print("Encoded:", encoded)

decoded = decode_polyline(encoded, units="feet")
```

Parse a KML file:

```python
from aerosquash import kml_to_points

points = kml_to_points("flight.kml")           # returns list of 6D tuples
# or from a string
points = kml_to_points(kml_string)
```

## Examples

### `examples/run_kinematic_dp.py`

Runs the Kinematic Douglas-Peucker pass against the 49-point
`flight_pattern_eps1000m` fixture, encodes, decodes, and prints the comparison
result.

```bash
cd reference
python examples/run_kinematic_dp.py
```

### `examples/run_kml_parser.py`

CLI helper that reads a KML file (default: `flight.kml`), converts it to 6D
tuples, and writes JSON to disk.

```bash
cd reference
python examples/run_kml_parser.py path/to/flight.kml path/to/kml-points.json
```

## Running Tests

```bash
python3 -m venv reference/.venv
source reference/.venv/bin/activate
python -m pip install -e "reference[dev]"
PYTHONPATH=reference/src pytest reference/tests
```

Runs 37 tests across 8 suites: polyline codec, kinematic DP invariants and
edge cases, KML parser, golden vectors, 6D property tests, hypothesis-based
property tests, and tolerance checks.

## Notes

- Altitude is kept in its input units (feet by default); the codec converts
  to meters internally per `spec/format.md`.
- The KML parser seeds the first point's speed/course with the cross-port
  placeholder `(0.20 kt, 0.0°)` so Python, JS, and Swift produce byte-identical
  encoded output for the same input.
- The reference implementation has no runtime dependency beyond NumPy.

## Types

Points are plain tuples of six floats:

```python
(lat, lng, alt, speed, course, time)
# lat, lng — decimal degrees
# alt       — feet or meters (depending on `units`)
# speed     — knots
# course    — degrees [0, 360)
# time      — seconds (usually relative to first point)
```

## API

### `kinematic_dp(points, epsilon, min_speed_change=5, min_course_change=10, units='feet')`

Simplifies a trajectory using the Kinematic Douglas-Peucker algorithm.

- **points**: `list[tuple]` — Input trajectory
- **epsilon**: `float` — Tolerance distance (in `units`)
- **min_speed_change**: `float` — Speed threshold (kt) for kinematic weighting
- **min_course_change**: `float` — Course threshold (°) for kinematic weighting
- **units**: `'feet'` \| `'meters'` — Unit system (default: `'feet'`)
- **Returns**: `list[tuple]` — Simplified trajectory

### `encode_polyline(points, units='feet')`

Encodes a 6D trajectory to a URL-safe polyline string.

- **points**: `list[tuple]` — Trajectory to encode
- **units**: `'feet'` \| `'meters'` — Unit system (default: `'feet'`)
- **Returns**: `str`

### `decode_polyline(encoded, units='feet')`

Decodes a polyline string back to trajectory tuples.

- **encoded**: `str`
- **units**: `'feet'` \| `'meters'`
- **Returns**: `list[tuple]`

### `kml_to_points(kml_input, uniform_interval_s=5.0)`

Parses KML content (string or file path) into `[(lat, lng, alt_m, speed_kts, course_deg, rel_time_s), ...]`.
Prefers `gx:Track` (timestamped), falls back to `LineString` with a uniform time step.

- **kml_input**: `str` — KML XML content or file path
- **uniform_interval_s**: `float` — Fallback time step in seconds
- **Returns**: `list[tuple]`

### `compare_simplified_decoded(simplified, decoded, tolerances=None, max_mismatches=5)`

Compares two trajectories with per-field tolerances.

- **simplified / decoded**: `list[tuple]`
- **tolerances**: `dict | None` — Per-field tolerance overrides
- **max_mismatches**: `int`
- **Returns**: dict with `ok`, `length_match`, `max_abs_diffs`, `mismatches`

## Cross-port Compatibility

See the root [`README.md`](../README.md), [`spec/format.md`](../spec/format.md),
and [`spec/compliance.md`](../spec/compliance.md) for the wire format, scaling
factors, and the compliance checklist that all ports must satisfy.
