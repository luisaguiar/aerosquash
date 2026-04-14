import Foundation

#if canImport(FoundationXML)
import FoundationXML
#endif

private let earthRadiusM: Double = 6_371_000

/// Great-circle distance between two lat/lng points (haversine formula).
/// - Returns: Distance in meters.
public func haversine(lat1: Double, lon1: Double, lat2: Double, lon2: Double) -> Double {
    let phi1 = lat1 * .pi / 180
    let phi2 = lat2 * .pi / 180
    let dphi = (lat2 - lat1) * .pi / 180
    let dlambda = (lon2 - lon1) * .pi / 180

    let a = sin(dphi / 2) * sin(dphi / 2) +
            cos(phi1) * cos(phi2) * sin(dlambda / 2) * sin(dlambda / 2)
    return 2 * earthRadiusM * atan2(sqrt(a), sqrt(1 - a))
}

/// Initial bearing (forward azimuth) from point 1 to point 2.
/// - Returns: Bearing in degrees [0, 360).
public func initialBearing(lat1: Double, lon1: Double, lat2: Double, lon2: Double) -> Double {
    let phi1 = lat1 * .pi / 180
    let phi2 = lat2 * .pi / 180
    let dlambda = (lon2 - lon1) * .pi / 180

    let y = sin(dlambda) * cos(phi2)
    let x = cos(phi1) * sin(phi2) - sin(phi1) * cos(phi2) * cos(dlambda)
    var brng = atan2(y, x) * 180 / .pi
    brng = (brng + 360).truncatingRemainder(dividingBy: 360)
    return brng
}

/// m/s to knots conversion factor.
private let msToKnots: Double = 1.9438444924406048

/// Parse KML content into 6D flight points.
///
/// Supports:
/// - `gx:Track` elements with `<when>` timestamps and `<gx:coord>` (preferred)
/// - Fallback to `LineString` `<coordinates>` with uniform time intervals
///
/// - Parameters:
///   - kmlString: Raw KML XML string.
///   - uniformIntervalS: Fallback time step for LineString (default 5s).
/// - Returns: Array of `Point6D` with altitude in meters, speed in knots, course in degrees.
public func kmlToPoints(_ kmlString: String, uniformIntervalS: Double = 5.0) -> [Point6D] {
    guard let data = kmlString.data(using: .utf8) else { return [] }

    let delegate = KMLParserDelegate()
    let parser = XMLParser(data: data)
    parser.delegate = delegate
    parser.parse()

    // Build temp points from parsed data
    struct TempPoint {
        let lat: Double
        let lng: Double
        let alt: Double
        let absTime: Double? // seconds since epoch, nil if no timestamp
    }

    var tempPoints: [TempPoint] = []

    if !delegate.trackCoords.isEmpty {
        // gx:Track path
        let count = min(delegate.trackWhens.count, delegate.trackCoords.count)
        for i in 0..<count {
            let (lng, lat, alt) = delegate.trackCoords[i]
            let absTime = delegate.trackWhens[i]
            tempPoints.append(TempPoint(lat: lat, lng: lng, alt: alt, absTime: absTime))
        }
    } else if !delegate.lineStringCoords.isEmpty {
        // LineString fallback
        for (lng, lat, alt) in delegate.lineStringCoords {
            tempPoints.append(TempPoint(lat: lat, lng: lng, alt: alt, absTime: nil))
        }
    }

    guard !tempPoints.isEmpty else { return [] }

    let firstTime = tempPoints[0].absTime ?? 0.0
    var result: [Point6D] = []

    for i in 0..<tempPoints.count {
        let tp = tempPoints[i]
        let relTime: Double
        if let abs = tp.absTime {
            relTime = abs - firstTime
        } else {
            relTime = Double(i) * uniformIntervalS
        }

        var speed = 0.20
        var course = 0.0

        if i > 0 {
            let prev = tempPoints[i - 1]
            let distM = haversine(lat1: prev.lat, lon1: prev.lng, lat2: tp.lat, lon2: tp.lng)
            let prevRelTime: Double
            if let abs = prev.absTime {
                prevRelTime = abs - firstTime
            } else {
                prevRelTime = Double(i - 1) * uniformIntervalS
            }
            let dt = relTime - prevRelTime
            if dt > 0 {
                speed = (distM / dt) * msToKnots
            }
            course = initialBearing(lat1: prev.lat, lon1: prev.lng, lat2: tp.lat, lon2: tp.lng)
        }

        result.append(Point6D(lat: tp.lat, lng: tp.lng, alt: tp.alt,
                               speed: speed, course: course, time: relTime))
    }

    return result
}

// MARK: - XML Parser Delegate

private class KMLParserDelegate: NSObject, XMLParserDelegate {
    // gx:Track data
    var trackWhens: [Double] = []      // epoch seconds
    var trackCoords: [(Double, Double, Double)] = [] // (lng, lat, alt)

    // LineString data
    var lineStringCoords: [(Double, Double, Double)] = []

    private var currentElement = ""
    private var currentText = ""
    private var insideTrack = false
    private var insideLineString = false

    func parser(_ parser: XMLParser, didStartElement elementName: String,
                namespaceURI: String?, qualifiedName: String?,
                attributes: [String: String] = [:]) {
        currentText = ""
        let local = elementName.components(separatedBy: ":").last ?? elementName
        currentElement = local

        if local == "Track" { insideTrack = true }
        if local == "LineString" { insideLineString = true }
    }

    func parser(_ parser: XMLParser, foundCharacters string: String) {
        currentText += string
    }

    func parser(_ parser: XMLParser, didEndElement elementName: String,
                namespaceURI: String?, qualifiedName: String?) {
        let local = elementName.components(separatedBy: ":").last ?? elementName
        let text = currentText.trimmingCharacters(in: .whitespacesAndNewlines)

        if insideTrack {
            if local == "when" && !text.isEmpty {
                if let date = parseISO8601(text) {
                    trackWhens.append(date.timeIntervalSince1970)
                }
            } else if local == "coord" && !text.isEmpty {
                let parts = text.split(separator: " ").map(String.init)
                if parts.count >= 3,
                   let lng = Double(parts[0]),
                   let lat = Double(parts[1]),
                   let alt = Double(parts[2]) {
                    trackCoords.append((lng, lat, alt))
                }
            } else if local == "Track" {
                insideTrack = false
            }
        }

        if insideLineString && local == "coordinates" && !text.isEmpty {
            let lines = text.split(whereSeparator: { $0.isWhitespace })
            for line in lines {
                let parts = line.split(separator: ",").map(String.init)
                if parts.count >= 3,
                   let lng = Double(parts[0]),
                   let lat = Double(parts[1]),
                   let alt = Double(parts[2]) {
                    lineStringCoords.append((lng, lat, alt))
                }
            }
        }

        if local == "LineString" { insideLineString = false }
        currentText = ""
    }

    private func parseISO8601(_ string: String) -> Date? {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = formatter.date(from: string) { return date }
        formatter.formatOptions = [.withInternetDateTime]
        return formatter.date(from: string)
    }
}
