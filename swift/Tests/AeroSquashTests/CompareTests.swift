import XCTest
@testable import AeroSquash

final class CompareTests: XCTestCase {

    func testIdenticalPointsOK() {
        let points = [
            Point6D(lat: 37.0, lng: -122.0, alt: 1000, speed: 50, course: 0, time: 0),
            Point6D(lat: 37.001, lng: -122.001, alt: 1010, speed: 52, course: 5, time: 1),
        ]
        let result = compareSimplifiedDecoded(points, points)
        XCTAssertTrue(result.ok)
        XCTAssertTrue(result.lengthMatch)
        XCTAssertTrue(result.mismatches.isEmpty)
    }

    func testLengthMismatch() {
        let a = [Point6D(lat: 37, lng: -122, alt: 1000, speed: 50, course: 0, time: 0)]
        let b: [Point6D] = []
        let result = compareSimplifiedDecoded(a, b)
        XCTAssertFalse(result.ok)
        XCTAssertFalse(result.lengthMatch)
    }

    func testCourseWrapInComparison() {
        let a = [Point6D(lat: 37, lng: -122, alt: 1000, speed: 50, course: 359.999, time: 0)]
        let b = [Point6D(lat: 37, lng: -122, alt: 1000, speed: 50, course: 0.001, time: 0)]
        let result = compareSimplifiedDecoded(a, b)
        // diff = 0.002° which is > 1e-3 tolerance
        XCTAssertFalse(result.ok)
    }

    func testDefaultTolerances() {
        let tol = Tolerances.default
        XCTAssertEqual(tol.lat, 1e-5)
        XCTAssertEqual(tol.lng, 1e-5)
        XCTAssertEqual(tol.alt, 1e-2)
        XCTAssertEqual(tol.speed, 1e-4)
        XCTAssertEqual(tol.course, 1e-3)
        XCTAssertEqual(tol.time, 1e-4)
    }
}
