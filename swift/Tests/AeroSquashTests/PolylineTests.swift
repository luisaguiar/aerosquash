import XCTest
@testable import AeroSquash

final class PolylineTests: XCTestCase {

    // MARK: - Round-trip identity

    func testRoundTripIdentity() {
        let points = [
            Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 50, course: 0, time: 0),
            Point6D(lat: 37.001, lng: -122.001, alt: 1010, speed: 52, course: 5, time: 1),
            Point6D(lat: 37.002, lng: -122.002, alt: 1020, speed: 54, course: 10, time: 2),
        ]
        let encoded = encodePolyline(points)
        let decoded = decodePolyline(encoded)
        let result = compareSimplifiedDecoded(points, decoded)
        XCTAssertTrue(result.ok, "Round-trip mismatch: \(result.mismatches)")
    }

    func testRoundTripMeters() {
        let points = [
            Point6D(lat: 37.0, lng: -122.0, alt: 300, speed: 50, course: 0, time: 0),
            Point6D(lat: 37.001, lng: -122.001, alt: 310, speed: 52, course: 5, time: 1),
        ]
        let encoded = encodePolyline(points, units: .meters)
        let decoded = decodePolyline(encoded, units: .meters)
        let result = compareSimplifiedDecoded(points, decoded)
        XCTAssertTrue(result.ok)
    }

    func testDeterminism() {
        let points = [
            Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 60, course: 90, time: 0),
            Point6D(lat: 37.001, lng: -121.999, alt: 1005, speed: 62, course: 95, time: 5),
        ]
        let e1 = encodePolyline(points)
        let e2 = encodePolyline(points)
        XCTAssertEqual(e1, e2, "Encoding must be deterministic")
    }

    // MARK: - Course wrapping

    func testCourseWrapping359to1() {
        let points = [
            Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 50, course: 359, time: 0),
            Point6D(lat: 37.001, lng: -122.0, alt: 1000, speed: 50, course: 1, time: 5),
        ]
        let encoded = encodePolyline(points)
        let decoded = decodePolyline(encoded)
        let result = compareSimplifiedDecoded(points, decoded)
        XCTAssertTrue(result.ok, "Course wrapping 359→1 failed: \(result.mismatches)")
    }

    func testCourseWrapping1to359() {
        let points = [
            Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 50, course: 1, time: 0),
            Point6D(lat: 37.001, lng: -122.0, alt: 1000, speed: 50, course: 359, time: 5),
        ]
        let encoded = encodePolyline(points)
        let decoded = decodePolyline(encoded)
        let result = compareSimplifiedDecoded(points, decoded)
        XCTAssertTrue(result.ok, "Course wrapping 1→359 failed: \(result.mismatches)")
    }

    // MARK: - Empty / edge

    func testEncodeDecodeEmpty() {
        let encoded = encodePolyline([])
        XCTAssertEqual(encoded, "")
        let decoded = decodePolyline(encoded)
        XCTAssertTrue(decoded.isEmpty)
    }

    func testSinglePoint() {
        let points = [Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 0, course: 0, time: 0)]
        let encoded = encodePolyline(points)
        let decoded = decodePolyline(encoded)
        XCTAssertEqual(decoded.count, 1)
        let result = compareSimplifiedDecoded(points, decoded)
        XCTAssertTrue(result.ok)
    }

    // MARK: - Character range

    func testEncodedCharsAreASCIIPrintable() {
        let points = [
            Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 50, course: 0, time: 0),
            Point6D(lat: 37.1, lng: -121.9, alt: 2000, speed: 120, course: 180, time: 60),
        ]
        let encoded = encodePolyline(points)
        for ch in encoded.unicodeScalars {
            XCTAssertGreaterThanOrEqual(ch.value, 63, "Char \(ch) below range")
            XCTAssertLessThanOrEqual(ch.value, 126, "Char \(ch) above range")
        }
    }

    // MARK: - Negative deltas

    func testNegativeDeltas() {
        let points = [
            Point6D(lat: 37.001, lng: -122.0, alt: 2000, speed: 100, course: 180, time: 10),
            Point6D(lat: 37.0, lng: -122.001, alt: 1000, speed: 50, course: 90, time: 20),
        ]
        let encoded = encodePolyline(points)
        let decoded = decodePolyline(encoded)
        let result = compareSimplifiedDecoded(points, decoded)
        XCTAssertTrue(result.ok)
    }
}
