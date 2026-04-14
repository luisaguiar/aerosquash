import Foundation

// MARK: - Scaling factors (fixed — must match spec/format.md)

private let latLngScale: Double = 1e6   // ~0.1 meter precision
private let altScale: Double    = 1e4   // 0.0001 m
private let speedScale: Double  = 1e5   // 0.00001 kt
private let courseScale: Double = 1e5   // 0.00001 deg
private let timeScale: Double   = 1e4   // 0.0001 s

private let ftToM: Double = 0.3048

// MARK: - Course delta wrapping

/// Smallest angular difference in [-180, +180].
func courseDelta(_ newCourse: Double, _ oldCourse: Double) -> Double {
    var delta = (newCourse - oldCourse).truncatingRemainder(dividingBy: 360)
    if delta < 0 { delta += 360 }  // force into [0, 360)
    if delta > 180 { delta -= 360 } // bring into [-180, +180]
    return delta
}

// MARK: - Varint encoding (zigzag + 5-bit chunks + ASCII offset 63)

/// Encode a single signed integer as a variable-length string (Google Polyline style).
func encodeValue(_ value: Int) -> String {
    var v: Int
    if value < 0 {
        v = ~(value << 1)
    } else {
        v = value << 1
    }

    var encoded = ""
    while v >= 0x20 {
        let scalar = Unicode.Scalar((0x20 | (v & 0x1f)) + 63)!
        encoded.append(Character(scalar))
        v >>= 5
    }
    let scalar = Unicode.Scalar(v + 63)!
    encoded.append(Character(scalar))
    return encoded
}

/// Decode a single variable-length encoded value. Returns (value, charsConsumed).
func decodeValue(_ chars: Substring) -> (Int, Int) {
    var index = chars.startIndex
    var value = 0
    var shift = 0

    while index < chars.endIndex {
        let byte = Int(chars[index].asciiValue!) - 63
        value |= (byte & 0x1f) << shift
        shift += 5
        index = chars.index(after: index)
        if byte & 0x20 == 0 { break }
    }

    let result = (value & 1) != 0 ? ~(value >> 1) : (value >> 1)
    return (result, chars.distance(from: chars.startIndex, to: index))
}

// MARK: - Public API

/// Encode 6D flight points into an extended Google Polyline string.
///
/// Course deltas wrap correctly (-180° to +180°). Altitude is converted to
/// meters internally regardless of input units.
///
/// - Parameters:
///   - points: Simplified trajectory points.
///   - units: `.feet` (default) or `.meters` for altitude.
/// - Returns: Compact, URL-safe encoded string.
public func encodePolyline(_ points: [Point6D], units: Units = .feet) -> String {
    let pts: [Point6D]
    if units == .feet {
        pts = points.map {
            Point6D(lat: $0.lat, lng: $0.lng, alt: $0.alt * ftToM,
                    speed: $0.speed, course: $0.course, time: $0.time)
        }
    } else {
        pts = points
    }

    var encoded = ""
    var lastLat = 0.0, lastLng = 0.0, lastAlt = 0.0
    var lastSpeed = 0.0, lastCourse = 0.0, lastTime = 0.0

    for p in pts {
        let dLat = Int(((p.lat - lastLat) * latLngScale).rounded())
        let dLng = Int(((p.lng - lastLng) * latLngScale).rounded())
        let dAlt = Int(((p.alt - lastAlt) * altScale).rounded())
        let dSpeed = Int(((p.speed - lastSpeed) * speedScale).rounded())
        let dCourse = Int((courseDelta(p.course, lastCourse) * courseScale).rounded())
        let dTime = Int(((p.time - lastTime) * timeScale).rounded())

        encoded += encodeValue(dLat)
        encoded += encodeValue(dLng)
        encoded += encodeValue(dAlt)
        encoded += encodeValue(dSpeed)
        encoded += encodeValue(dCourse)
        encoded += encodeValue(dTime)

        lastLat = p.lat; lastLng = p.lng; lastAlt = p.alt
        lastSpeed = p.speed; lastCourse = p.course; lastTime = p.time
    }

    return encoded
}

/// Decode an extended Google Polyline string back to 6D flight points.
///
/// - Parameters:
///   - encoded: The polyline string from `encodePolyline`.
///   - units: `.feet` (default) or `.meters` for output altitude.
/// - Returns: Decoded trajectory points.
public func decodePolyline(_ encoded: String, units: Units = .feet) -> [Point6D] {
    var points: [Point6D] = []
    var idx = encoded.startIndex
    var lat = 0.0, lng = 0.0, alt = 0.0
    var speed = 0.0, course = 0.0, time = 0.0

    while idx < encoded.endIndex {
        let remaining = encoded[idx...]

        let (dLat, c1) = decodeValue(remaining)
        idx = encoded.index(idx, offsetBy: c1)
        lat += Double(dLat) / latLngScale

        let (dLng, c2) = decodeValue(encoded[idx...])
        idx = encoded.index(idx, offsetBy: c2)
        lng += Double(dLng) / latLngScale

        let (dAlt, c3) = decodeValue(encoded[idx...])
        idx = encoded.index(idx, offsetBy: c3)
        alt += Double(dAlt) / altScale

        let (dSpeed, c4) = decodeValue(encoded[idx...])
        idx = encoded.index(idx, offsetBy: c4)
        speed += Double(dSpeed) / speedScale

        let (dCourse, c5) = decodeValue(encoded[idx...])
        idx = encoded.index(idx, offsetBy: c5)
        course = (course + Double(dCourse) / courseScale).truncatingRemainder(dividingBy: 360)
        if course < 0 { course += 360 }

        let (dTime, c6) = decodeValue(encoded[idx...])
        idx = encoded.index(idx, offsetBy: c6)
        time += Double(dTime) / timeScale

        points.append(Point6D(lat: lat, lng: lng, alt: alt,
                              speed: speed, course: course, time: time))
    }

    // Convert altitude back to feet if requested
    if units == .feet {
        return points.map {
            Point6D(lat: $0.lat, lng: $0.lng, alt: $0.alt / ftToM,
                    speed: $0.speed, course: $0.course, time: $0.time)
        }
    }

    return points
}
