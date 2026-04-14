#!/usr/bin/env swift
// Parse a KML file to 6D flight points and write JSON to disk.
//
// Usage:
//   cd swift
//   swift run RunKMLParser path/to/flight.kml [output.json]

import Foundation
import AeroSquash

func main() throws {
    let args = CommandLine.arguments
    let kmlPath = args.count > 1 ? args[1] : "flight.kml"
    let outputPath = args.count > 2 ? args[2] : "kml-points.json"

    let kmlString = try String(contentsOfFile: kmlPath, encoding: .utf8)
    let points = kmlToPoints(kmlString)

    // Serialize to JSON array of arrays
    let jsonArray = points.map { [$0.lat, $0.lng, $0.alt, $0.speed, $0.course, $0.time] }
    let data = try JSONSerialization.data(withJSONObject: jsonArray, options: [.prettyPrinted])
    try data.write(to: URL(fileURLWithPath: outputPath))

    print("Wrote \(points.count) points to \(outputPath)")
}

try main()
