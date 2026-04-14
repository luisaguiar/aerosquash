// Run kinematic Douglas-Peucker on the golden sample dataset, encode, decode, and compare.
//
// Usage:
//   cd swift
//   swift run RunKinematicDP

import AeroSquash

// Use the shared golden dataset (49-point flight pattern, same as
// js/test/golden/flight-pattern-eps1000.ts and
// spec/test_vectors/flight_pattern_eps1000m.py).

// 1. Simplify
let simplified = kinematicDP(sampleDatasetEps1000, epsilon: 32, units: .feet)
print("Original: \(sampleDatasetEps1000.count) points")
print("Simplified: \(simplified.count) points")

// 2. Encode to compact polyline string
let simplifiedTuples = simplified.map { $0.tuple }
let encoded = encodePolyline(simplified, units: .feet)
print("\nEncoded (\(encoded.count) chars):")
print(encoded)

// 3. Decode back
let decoded = decodePolyline(encoded, units: .feet)
print("\nDecoded: \(decoded.count) points")

// 4. Compare round-trip
let result = compareSimplifiedDecoded(simplified, decoded)
print("\nRound-trip OK: \(result.ok)")
print("Max diffs: \(result.maxAbsDiffs)")
if !result.mismatches.isEmpty {
    print("Mismatches:")
    for m in result.mismatches {
        print("  [\(m.index)] \(m.field): \(m.diff)")
    }
}
