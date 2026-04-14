/// AeroSquash — Kinematic-aware flight trajectory compression for aviation.
///
/// Lightweight library that simplifies and compresses flight paths
/// (lat/lng/alt/speed/course/time) while preserving kinematic features
/// like turns and climbs.
///
/// ## Quick Start
/// ```swift
/// let simplified = kinematicDP(points, epsilon: 20)
/// let encoded = encodePolyline(simplified)
/// let decoded = decodePolyline(encoded)
/// ```
public let aerosquashVersion = "0.1.0"
