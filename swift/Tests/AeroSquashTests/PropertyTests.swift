import XCTest
@testable import AeroSquash

final class PropertyTests: XCTestCase {

    // MARK: - 6D Properties

    func testTimeStrictlyIncreasing() {
        let points = Self.sampleTrajectory
        let simplified = kinematicDP(points, epsilon: 20)
        for i in 1..<simplified.count {
            XCTAssertGreaterThan(simplified[i].time, simplified[i-1].time,
                                 "Time not strictly increasing at \(i)")
        }
    }

    func testCourseInRange() {
        let points = Self.sampleTrajectory
        let simplified = kinematicDP(points, epsilon: 5)
        let encoded = encodePolyline(simplified)
        let decoded = decodePolyline(encoded)
        for (i, p) in decoded.enumerated() {
            XCTAssertGreaterThanOrEqual(p.course, 0, "Course < 0 at \(i)")
            XCTAssertLessThan(p.course, 360, "Course >= 360 at \(i)")
        }
    }

    func testSpeedNonNegative() {
        let points = Self.sampleTrajectory
        let simplified = kinematicDP(points, epsilon: 5)
        let encoded = encodePolyline(simplified)
        let decoded = decodePolyline(encoded)
        for (i, p) in decoded.enumerated() {
            XCTAssertGreaterThanOrEqual(p.speed, 0, "Negative speed at \(i)")
        }
    }

    func testSimplifiedSubsetOfOriginal() {
        let points = Self.sampleTrajectory
        let simplified = kinematicDP(points, epsilon: 20)
        XCTAssertLessThanOrEqual(simplified.count, points.count)
        XCTAssertGreaterThanOrEqual(simplified.count, 2) // at least endpoints
    }

    // MARK: - Varied trajectories round-trip

    func testVariedTrajectoriesRoundTrip() {
        let trajectories = [
            Self.sampleTrajectory,
            Self.climbTrajectory,
            Self.turnTrajectory,
        ]

        for (idx, traj) in trajectories.enumerated() {
            let simplified = kinematicDP(traj, epsilon: 10)
            let encoded = encodePolyline(simplified)
            let decoded = decodePolyline(encoded)
            let result = compareSimplifiedDecoded(simplified, decoded)
            XCTAssertTrue(result.ok, "Round-trip failed for trajectory \(idx): \(result.mismatches)")
        }
    }

    // MARK: - Fixtures

    private static let sampleTrajectory: [Point6D] = [
        Point6D(lat: 37.000, lng: -122.000, alt: 1000, speed: 60, course: 0, time: 0),
        Point6D(lat: 37.001, lng: -122.000, alt: 1050, speed: 62, course: 5, time: 10),
        Point6D(lat: 37.002, lng: -122.001, alt: 1100, speed: 65, course: 15, time: 20),
        Point6D(lat: 37.003, lng: -122.002, alt: 1150, speed: 63, course: 30, time: 30),
        Point6D(lat: 37.004, lng: -122.004, alt: 1200, speed: 60, course: 60, time: 40),
        Point6D(lat: 37.005, lng: -122.006, alt: 1250, speed: 58, course: 90, time: 50),
        Point6D(lat: 37.005, lng: -122.008, alt: 1300, speed: 55, course: 120, time: 60),
        Point6D(lat: 37.004, lng: -122.009, alt: 1200, speed: 60, course: 150, time: 70),
        Point6D(lat: 37.003, lng: -122.009, alt: 1100, speed: 65, course: 180, time: 80),
        Point6D(lat: 37.002, lng: -122.008, alt: 1000, speed: 70, course: 210, time: 90),
    ]

    private static let climbTrajectory: [Point6D] = [
        Point6D(lat: 37.0, lng: -122.0, alt: 500, speed: 80, course: 0, time: 0),
        Point6D(lat: 37.01, lng: -122.0, alt: 1000, speed: 85, course: 0, time: 30),
        Point6D(lat: 37.02, lng: -122.0, alt: 2000, speed: 90, course: 0, time: 60),
        Point6D(lat: 37.03, lng: -122.0, alt: 3000, speed: 95, course: 0, time: 90),
        Point6D(lat: 37.04, lng: -122.0, alt: 5000, speed: 100, course: 0, time: 120),
    ]

    private static let turnTrajectory: [Point6D] = [
        Point6D(lat: 37.0, lng: -122.0, alt: 2000, speed: 90, course: 0, time: 0),
        Point6D(lat: 37.001, lng: -122.0, alt: 2000, speed: 90, course: 45, time: 5),
        Point6D(lat: 37.002, lng: -121.999, alt: 2000, speed: 90, course: 90, time: 10),
        Point6D(lat: 37.002, lng: -121.998, alt: 2000, speed: 90, course: 135, time: 15),
        Point6D(lat: 37.001, lng: -121.998, alt: 2000, speed: 90, course: 180, time: 20),
        Point6D(lat: 37.0, lng: -121.998, alt: 2000, speed: 90, course: 225, time: 25),
        Point6D(lat: 37.0, lng: -121.999, alt: 2000, speed: 90, course: 270, time: 30),
        Point6D(lat: 37.0, lng: -122.0, alt: 2000, speed: 90, course: 315, time: 35),
        Point6D(lat: 37.001, lng: -122.0, alt: 2000, speed: 90, course: 0, time: 40),
    ]
}
