import Foundation

private let scaleLat: Double = 111_120.0  // meters per degree latitude

private let ftToM_dp: Double = 0.3048

/// Kinematic-aware Douglas-Peucker simplification for flight trajectories.
///
/// Preserves points where the aircraft changes behavior significantly
/// (speed, course, or spatial deviation) even if the pure perpendicular
/// distance is small — perfect for pattern work, turns, and climb/descent.
///
/// - Parameters:
///   - points: Input trajectory as 6D points. Altitude in the specified units.
///   - epsilon: Maximum allowed deviation in the specified units.
///   - minSpeedChange: Speed threshold for kinematic weighting (default 5 kt).
///   - minCourseChange: Course threshold for kinematic weighting (default 10°).
///   - units: `.feet` (default) or `.meters`.
/// - Returns: Simplified trajectory retaining endpoints and kinematically significant points.
public func kinematicDP(
    _ points: [Point6D],
    epsilon: Double,
    minSpeedChange: Double = 5,
    minCourseChange: Double = 10,
    units: Units = .feet
) -> [Point6D] {
    guard points.count > 2 else { return points }

    // Convert epsilon and altitudes to meters for consistent calculation
    let epsilonM: Double
    let pointsM: [Point6D]
    if units == .feet {
        epsilonM = epsilon * ftToM_dp
        pointsM = points.map {
            Point6D(lat: $0.lat, lng: $0.lng, alt: $0.alt * ftToM_dp,
                    speed: $0.speed, course: $0.course, time: $0.time)
        }
    } else {
        epsilonM = epsilon
        pointsM = points
    }

    func perpendicularDistance(_ pt: Point6D, _ lineStart: Point6D, _ lineEnd: Point6D) -> Double {
        let scaleLng = scaleLat * cos(lineStart.lat * .pi / 180)

        let dx = (lineEnd.lat - lineStart.lat) * scaleLat
        let dy = (lineEnd.lng - lineStart.lng) * scaleLng
        let dz = lineEnd.alt - lineStart.alt
        let length = sqrt(dx * dx + dy * dy + dz * dz)

        guard length != 0 else { return 0 }

        let px = (pt.lat - lineStart.lat) * scaleLat
        let py = (pt.lng - lineStart.lng) * scaleLng
        let pz = pt.alt - lineStart.alt

        var t = (px * dx + py * dy + pz * dz) / (length * length)
        t = max(0, min(1, t))

        let projX = t * dx, projY = t * dy, projZ = t * dz
        return sqrt(
            (px - projX) * (px - projX) +
            (py - projY) * (py - projY) +
            (pz - projZ) * (pz - projZ)
        )
    }

    func kinematicWeight(_ pt: Point6D, _ prev: Point6D) -> Double {
        let speedDelta = abs(pt.speed - prev.speed)
        var cDelta = abs(pt.course - prev.course).truncatingRemainder(dividingBy: 360)
        cDelta = min(cDelta, 360 - cDelta)
        return 1 + (speedDelta / minSpeedChange) + (cDelta / minCourseChange)
    }

    func recurse(_ startIdx: Int, _ endIdx: Int) -> [Int] {
        guard endIdx > startIdx + 1 else { return [] }

        var maxDist = 0.0
        var maxIdx = -1

        for i in (startIdx + 1)..<endIdx {
            let dist = perpendicularDistance(pointsM[i], pointsM[startIdx], pointsM[endIdx])
            let weighted = dist * kinematicWeight(pointsM[i], pointsM[startIdx])
            if weighted > maxDist {
                maxDist = weighted
                maxIdx = i
            }
        }

        guard maxDist > epsilonM else { return [] }

        let left = recurse(startIdx, maxIdx)
        let right = recurse(maxIdx, endIdx)
        return left + [maxIdx] + right
    }

    let interiorIndices = recurse(0, pointsM.count - 1)
    var indices = Set([0, pointsM.count - 1])
    indices.formUnion(interiorIndices)
    let sorted = indices.sorted()

    // Return points in original units
    if units == .feet {
        return sorted.map { i in
            let p = pointsM[i]
            return Point6D(lat: p.lat, lng: p.lng, alt: p.alt / ftToM_dp,
                           speed: p.speed, course: p.course, time: p.time)
        }
    }
    return sorted.map { pointsM[$0] }
}
