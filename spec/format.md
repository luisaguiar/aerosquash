# AeroSquash Wire Format Specification v0.1

## Core Principles
- Lossy but kinematically faithful simplification using weighted Douglas-Peucker
- 6D points: (latitude, longitude, altitude, speed_kts, course_deg_true, time_seconds)
- Differential variable-length integer encoding (Google Polyline style, extended)
- Course deltas wrapped (-180° to +180°)
- Altitude encoded in **meters** internally (even if input/output is feet)
- Round-trip error must be << typical GPS/altimeter error (~3–10 m horizontal, ~10–30 ft vertical)

## Scaling Factors (fixed – do NOT change without v1.0 bump)
- lat/lng:      1e6     → ~0.1 meter precision
- altitude:     1e4     → 0.0001 m (~0.0003 ft)
- speed (kts):  1e5     → 0.00001 kt
- course (deg): 1e5     → 0.00001°
- time (s):     1e4     → 0.0001 s

## Encoding Rules
1. All values converted to meters internally (feet → ×0.3048)
2. Differences computed from previous point (first point uses 0,0,0,0,0,0 origin)
3. Course delta = ((new - old) % 360); if > 180 then -= 360
4. Each delta → zigzag varint (same as Google Polyline):
   - value << 1, invert if negative, LSB indicates sign
   - split into 5-bit chunks, continue bit set on all but last
   - offset by 63 → ASCII 63–126 range
5. Order per point: Δlat, Δlng, Δalt, Δspeed, Δcourse, Δtime

## Floating-point Rules
- Use round-to-nearest, ties to even (Python `round()`, JS `Math.round()`)
- Implementations MAY differ by ±1 ulp on decoded values — acceptable
- Comparison tolerances (must pass): see compare_utils.py defaults

## Golden Files
- Located in spec/test-vectors/
- Each contains original points, simplified points, encoded string, decoded points