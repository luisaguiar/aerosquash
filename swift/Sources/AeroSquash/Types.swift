import Foundation

/// Units for altitude and epsilon values.
public enum Units: String, Sendable {
    case feet
    case meters
}

/// A 6D flight trajectory point.
public struct Point6D: Equatable, Sendable {
    public var lat: Double      // decimal degrees
    public var lng: Double      // decimal degrees
    public var alt: Double      // feet or meters (depends on context)
    public var speed: Double    // knots
    public var course: Double   // degrees [0, 360)
    public var time: Double     // seconds (usually relative)

    public init(lat: Double, lng: Double, alt: Double, speed: Double, course: Double, time: Double) {
        self.lat = lat
        self.lng = lng
        self.alt = alt
        self.speed = speed
        self.course = course
        self.time = time
    }

    /// Create from a 6-element tuple array [lat, lng, alt, speed, course, time].
    public init(_ tuple: [Double]) {
        precondition(tuple.count == 6, "Point6D requires exactly 6 values")
        self.lat = tuple[0]
        self.lng = tuple[1]
        self.alt = tuple[2]
        self.speed = tuple[3]
        self.course = tuple[4]
        self.time = tuple[5]
    }

    /// Convert to a 6-element array.
    public var tuple: [Double] {
        [lat, lng, alt, speed, course, time]
    }
}

/// Per-field tolerances for round-trip comparison.
public struct Tolerances: Sendable {
    public var lat: Double
    public var lng: Double
    public var alt: Double
    public var speed: Double
    public var course: Double
    public var time: Double

    public static let `default` = Tolerances(
        lat: 1e-5,
        lng: 1e-5,
        alt: 1e-2,
        speed: 1e-4,
        course: 1e-3,
        time: 1e-4
    )

    public init(lat: Double = 1e-5, lng: Double = 1e-5, alt: Double = 1e-2,
                speed: Double = 1e-4, course: Double = 1e-3, time: Double = 1e-4) {
        self.lat = lat
        self.lng = lng
        self.alt = alt
        self.speed = speed
        self.course = course
        self.time = time
    }
}

/// A single field-level mismatch found during comparison.
public struct Mismatch: Sendable {
    public let index: Int
    public let field: String
    public let simplified: Double
    public let decoded: Double
    public let diff: Double
}

/// Result of comparing simplified vs decoded points.
public struct CompareResult: Sendable {
    public let ok: Bool
    public let lengthMatch: Bool
    public let lengths: (Int, Int)
    public let maxAbsDiffs: [String: Double]
    public let mismatches: [Mismatch]
}
