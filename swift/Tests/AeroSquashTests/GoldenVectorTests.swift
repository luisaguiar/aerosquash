import XCTest
@testable import AeroSquash

final class GoldenVectorTests: XCTestCase {

    // MARK: - Golden: tiny_flight with epsilon=0

    /// The exact encoded string from the Python reference for the 5-point tiny_flight dataset.
    static let tinyFlightEps0Encoded =
        "_shqeA~fhugF_c`yD_sdpH??S?_pz@_seK_qo]_pRSR_pz@_seK_qo]_pRSR" +
        "_pz@_ibE_c`|@_pRS?_pz@??_pR"

    /// tiny_flight: 5 points from test data
    static let tinyFlight: [Point6D] = [
        Point6D(lat: 37.0, lng: -122.0, alt: 1000.0, speed: 50.0, course: 0.0, time: 0.0),
        Point6D(lat: 37.00001, lng: -122.0, alt: 1010.0, speed: 52.0, course: 5.0, time: 1.0),
        Point6D(lat: 37.00002, lng: -122.00001, alt: 1020.0, speed: 54.0, course: 10.0, time: 2.0),
        Point6D(lat: 37.00003, lng: -122.00002, alt: 1030.0, speed: 55.0, course: 20.0, time: 3.0),
        Point6D(lat: 37.00004, lng: -122.00002, alt: 1040.0, speed: 55.0, course: 20.0, time: 4.0),
    ]

    func testGoldenTinyFlightEps0() {
        let simplified = kinematicDP(Self.tinyFlight, epsilon: 0.0)
        XCTAssertEqual(simplified.count, 5, "All 5 points should be retained at epsilon=0")

        let encoded = encodePolyline(simplified)
        XCTAssertEqual(encoded, Self.tinyFlightEps0Encoded,
                       "Encoded string must match Python reference golden vector")
    }

    func testGoldenTinyFlightRoundTrip() {
        let simplified = kinematicDP(Self.tinyFlight, epsilon: 0.0)
        let encoded = encodePolyline(simplified)
        let decoded = decodePolyline(encoded)
        let result = compareSimplifiedDecoded(simplified, decoded)
        XCTAssertTrue(result.ok, "Round-trip comparison failed: \(result.mismatches)")
    }

    // MARK: - Golden: flight_pattern_eps1000m with epsilon=50

    func testGoldenFlightPatternEps1000mEps50() {
        let simplified = kinematicDP(goldenDatasetEps1000, epsilon: 50.0, units: .feet)
        let encoded = encodePolyline(simplified, units: .feet)
        XCTAssertEqual(simplified.count, 49,
                       "Expected 49 simplified points (matches Python reference)")
        XCTAssertEqual(encoded.count, 1149,
                       "Expected 1149-char encoded string (matches Python reference)")
    }

    func testGoldenFlightPatternEps1000mRoundTrip() {
        let simplified = kinematicDP(goldenDatasetEps1000, epsilon: 50.0, units: .feet)
        let encoded = encodePolyline(simplified, units: .feet)
        let decoded = decodePolyline(encoded, units: .feet)
        let result = compareSimplifiedDecoded(simplified, decoded)
        XCTAssertTrue(result.ok, "Golden eps1000m round-trip failed: \(result.mismatches)")
    }

    // MARK: - Full pipeline round-trip with sample points

    func testFullPipelineRoundTrip() {
        let points = [
            Point6D(lat: 37.00000, lng: -122.00000, alt: 1000.0, speed: 60.0, course: 0.0, time: 0.0),
            Point6D(lat: 37.00005, lng: -122.00002, alt: 1010.0, speed: 62.0, course: 5.0, time: 4.0),
            Point6D(lat: 37.00010, lng: -122.00005, alt: 1020.0, speed: 64.0, course: 10.0, time: 8.0),
            Point6D(lat: 37.00020, lng: -122.00008, alt: 1030.0, speed: 63.0, course: 15.0, time: 12.0),
            Point6D(lat: 37.00030, lng: -122.00010, alt: 1040.0, speed: 62.0, course: 20.0, time: 16.0),
        ]
        let simplified = kinematicDP(points, epsilon: 20)
        let encoded = encodePolyline(simplified)
        let decoded = decodePolyline(encoded)
        let result = compareSimplifiedDecoded(simplified, decoded)
        XCTAssertTrue(result.ok, "Full pipeline round-trip failed: \(result.mismatches)")
    }
}
