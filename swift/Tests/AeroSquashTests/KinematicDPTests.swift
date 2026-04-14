import XCTest
@testable import AeroSquash

final class KinematicDPTests: XCTestCase {

    // MARK: - Edge cases

    func testEmptyInput() {
        XCTAssertTrue(kinematicDP([], epsilon: 10).isEmpty)
    }

    func testSinglePoint() {
        let point = Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 0, course: 0, time: 0)
        let result = kinematicDP([point], epsilon: 10)
        XCTAssertEqual(result.count, 1)
        XCTAssertEqual(result[0], point)
    }

    func testTwoPoints() {
        let points = [
            Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 0, course: 0, time: 0),
            Point6D(lat: 37.00001, lng: -122.0, alt: 1000, speed: 10, course: 0, time: 1),
        ]
        let result = kinematicDP(points, epsilon: 10)
        XCTAssertEqual(result.count, 2)
    }

    // MARK: - Endpoints always preserved

    func testEndpointsPreserved() {
        let points = [
            Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 90, course: 0, time: 0),
            Point6D(lat: 37.0001, lng: -122.0, alt: 1002, speed: 90, course: 0, time: 5),
            Point6D(lat: 37.0002, lng: -122.0, alt: 1004, speed: 90, course: 0, time: 10),
            Point6D(lat: 37.0003, lng: -122.0, alt: 1006, speed: 90, course: 0, time: 15),
        ]
        let result = kinematicDP(points, epsilon: 9999)
        XCTAssertTrue(result.count >= 2)
        XCTAssertEqual(result.first!.lat, points.first!.lat)
        XCTAssertEqual(result.last!.lat, points.last!.lat)
    }

    // MARK: - Time monotonic

    func testTimeMonotonic() {
        let points = holdingPattern
        let result = kinematicDP(points, epsilon: 20)
        for i in 1..<result.count {
            XCTAssertGreaterThan(result[i].time, result[i - 1].time,
                                 "Time must be strictly increasing at index \(i)")
        }
    }

    // MARK: - No consecutive duplicates

    func testNoConsecutiveDuplicates() {
        let points = holdingPattern
        let result = kinematicDP(points, epsilon: 5)
        for i in 1..<result.count {
            XCTAssertFalse(
                result[i].lat == result[i-1].lat &&
                result[i].lng == result[i-1].lng &&
                result[i].alt == result[i-1].alt,
                "Consecutive duplicates at index \(i)"
            )
        }
    }

    // MARK: - Larger epsilon → fewer points

    func testEpsilonScaling() {
        let points = holdingPattern
        let small = kinematicDP(points, epsilon: 5)
        let large = kinematicDP(points, epsilon: 500)
        XCTAssertGreaterThanOrEqual(small.count, large.count,
                                    "Smaller epsilon should retain >= points")
    }

    // MARK: - Units conversion

    func testFeetVsMeters() {
        let points = holdingPattern
        let feetResult = kinematicDP(points, epsilon: 100, units: .feet)
        // 100 feet ≈ 30.48 meters
        let mResult = kinematicDP(points, epsilon: 30.48, units: .meters)
        // Should produce similar (not necessarily identical) simplification
        XCTAssertTrue(abs(feetResult.count - mResult.count) <= 2,
                      "Feet vs meters should produce similar results")
    }

    // MARK: - Speed/course retention

    func testSpeedChangeRetained() {
        // Middle point has huge speed change + lateral offset; kinematic weight amplifies retention
        let points = [
            Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 50, course: 0, time: 0),
            Point6D(lat: 37.00005, lng: -122.00001, alt: 1000, speed: 200, course: 0, time: 5),
            Point6D(lat: 37.0001, lng: -122.0, alt: 1000, speed: 50, course: 0, time: 10),
        ]
        // weighted dist ≈ 0.89m * 31 ≈ 27.6m → use epsilon 20ft ≈ 6m so point is retained
        let result = kinematicDP(points, epsilon: 20)
        XCTAssertEqual(result.count, 3, "Point with large speed change should be retained")
    }

    func testCourseChangeRetained() {
        // Middle point has sharp turn + lateral offset; kinematic weight amplifies retention
        let points = [
            Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 50, course: 0, time: 0),
            Point6D(lat: 37.00005, lng: -122.00001, alt: 1000, speed: 50, course: 90, time: 5),
            Point6D(lat: 37.0001, lng: -122.0, alt: 1000, speed: 50, course: 0, time: 10),
        ]
        // weighted dist ≈ 0.89m * 10 ≈ 8.9m → epsilon 20ft ≈ 6m, retained
        let result = kinematicDP(points, epsilon: 20)
        XCTAssertEqual(result.count, 3, "Point with sharp course change should be retained")
    }

    // MARK: - Fixtures

    private var holdingPattern: [Point6D] {
        [
            Point6D(lat: 37.00000, lng: -122.00000, alt: 1000.0, speed: 80.0, course: 0.0, time: 0.0),
            Point6D(lat: 37.00010, lng: -122.00020, alt: 1010.0, speed: 78.0, course: 45.0, time: 5.0),
            Point6D(lat: 37.00020, lng: -122.00010, alt: 1015.0, speed: 76.0, course: 90.0, time: 10.0),
            Point6D(lat: 37.00010, lng: -122.00000, alt: 1012.0, speed: 74.0, course: 180.0, time: 15.0),
            Point6D(lat: 37.00000, lng: -122.00010, alt: 1008.0, speed: 72.0, course: 270.0, time: 20.0),
            Point6D(lat: 37.00000, lng: -122.00000, alt: 1005.0, speed: 70.0, course: 0.0, time: 25.0),
        ]
    }
}
