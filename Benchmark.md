# Benchmarks

Dataset: 2466 points (~43-minute flight segment near Fayetteville/Johnson County, AR / XNA area). High-density low-speed segments (ground/taxi/pattern work with many near-zero moves and speed=0).

Baselines:
- Raw JSON: 201751 bytes
- Gzipped JSON: 60864 bytes

Results (gzip on encoded string):

| ε (m) | Points Kept | Encoded (bytes) | Gzipped (bytes) | vs Raw JSON | vs Gzipped JSON |
|-------|-------------|-----------------|-----------------|-------------|-----------------|
| 10    | 75          | 1480            | 1040            | 97.8%       | 92.1%           |
| 50    | 30          | 650             | 509             | 98.9%       | 96.1%           |
| 100   | 21          | 469             | 378             | 99.2%       | 97.1%           |

Notes:
- Exceptional ratios due to repetitive low-speed ground/pattern data.
- Kinematic weighting retained critical course/speed changes even at 100 m.
- Further gains possible with batch dictionary (zstd) on multiple similar flights.
- Deviation metrics (max/avg perp error) available on request.