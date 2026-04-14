import Foundation

/// Circular distance between two course angles.
private func courseDiff(_ a: Double, _ b: Double) -> Double {
    let delta = abs(a - b).truncatingRemainder(dividingBy: 360)
    return min(delta, 360 - delta)
}

/// Compare simplified vs decoded 6D points with per-field tolerances.
///
/// - Parameters:
///   - simplified: Original simplified points.
///   - decoded: Points after encode → decode round-trip.
///   - tolerances: Per-field tolerances (defaults to `Tolerances.default`).
///   - maxMismatches: Maximum mismatches to report (default 5).
/// - Returns: A `CompareResult` with `ok` flag, diffs, and sample mismatches.
public func compareSimplifiedDecoded(
    _ simplified: [Point6D],
    _ decoded: [Point6D],
    tolerances: Tolerances = .default,
    maxMismatches: Int = 5
) -> CompareResult {
    let fields = ["lat", "lng", "alt", "speed", "course", "time"]
    let lengthMatch = simplified.count == decoded.count
    var maxAbsDiffs: [String: Double] = [:]
    for f in fields { maxAbsDiffs[f] = 0 }
    var mismatches: [Mismatch] = []

    let count = min(simplified.count, decoded.count)
    for idx in 0..<count {
        let s = simplified[idx]
        let d = decoded[idx]

        let pairs: [(String, Double, Double)] = [
            ("lat", s.lat, d.lat),
            ("lng", s.lng, d.lng),
            ("alt", s.alt, d.alt),
            ("speed", s.speed, d.speed),
            ("course", s.course, d.course),
            ("time", s.time, d.time),
        ]

        for (field, sVal, dVal) in pairs {
            let diff = field == "course" ? courseDiff(sVal, dVal) : abs(sVal - dVal)

            if diff > (maxAbsDiffs[field] ?? 0) {
                maxAbsDiffs[field] = diff
            }

            let tol: Double
            switch field {
            case "lat": tol = tolerances.lat
            case "lng": tol = tolerances.lng
            case "alt": tol = tolerances.alt
            case "speed": tol = tolerances.speed
            case "course": tol = tolerances.course
            case "time": tol = tolerances.time
            default: tol = 0
            }

            if diff > tol && mismatches.count < maxMismatches {
                mismatches.append(Mismatch(
                    index: idx, field: field,
                    simplified: sVal, decoded: dVal, diff: diff
                ))
            }
        }
    }

    let ok = lengthMatch && mismatches.isEmpty
    return CompareResult(
        ok: ok,
        lengthMatch: lengthMatch,
        lengths: (simplified.count, decoded.count),
        maxAbsDiffs: maxAbsDiffs,
        mismatches: mismatches
    )
}
