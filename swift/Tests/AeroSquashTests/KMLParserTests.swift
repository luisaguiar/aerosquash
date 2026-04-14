import XCTest
@testable import AeroSquash

final class KMLParserTests: XCTestCase {

    // MARK: - gx:Track parsing

    func testGxTrackParsing() {
        let kml = """
        <?xml version="1.0" encoding="UTF-8"?>
        <kml xmlns="http://www.opengis.net/kml/2.2"
             xmlns:gx="http://www.google.com/kml/ext/2.2">
          <Document>
            <Placemark>
              <gx:Track>
                <when>2024-01-01T00:00:00Z</when>
                <gx:coord>-122.0 37.0 100.0</gx:coord>
                <when>2024-01-01T00:00:10Z</when>
                <gx:coord>-122.001 37.001 110.0</gx:coord>
                <when>2024-01-01T00:00:20Z</when>
                <gx:coord>-122.002 37.002 120.0</gx:coord>
              </gx:Track>
            </Placemark>
          </Document>
        </kml>
        """
        let points = kmlToPoints(kml)
        XCTAssertEqual(points.count, 3)

        // First point: speed ~0, course 0, time 0
        XCTAssertEqual(points[0].time, 0.0)
        XCTAssertEqual(points[0].lat, 37.0, accuracy: 1e-6)
        XCTAssertEqual(points[0].lng, -122.0, accuracy: 1e-6)

        // Subsequent points: time > 0, speed > 0
        XCTAssertEqual(points[1].time, 10.0, accuracy: 0.1)
        XCTAssertGreaterThan(points[1].speed, 0)
        XCTAssertGreaterThan(points[1].course, 0)
    }

    // MARK: - LineString fallback

    func testLineStringParsing() {
        let kml = """
        <?xml version="1.0" encoding="UTF-8"?>
        <kml xmlns="http://www.opengis.net/kml/2.2">
          <Document>
            <Placemark>
              <LineString>
                <coordinates>
                  -122.0,37.0,100.0
                  -122.001,37.001,110.0
                  -122.002,37.002,120.0
                </coordinates>
              </LineString>
            </Placemark>
          </Document>
        </kml>
        """
        let points = kmlToPoints(kml, uniformIntervalS: 5.0)
        XCTAssertEqual(points.count, 3)
        XCTAssertEqual(points[0].time, 0.0)
        XCTAssertEqual(points[1].time, 5.0)
        XCTAssertEqual(points[2].time, 10.0)
    }

    // MARK: - Haversine

    func testHaversineKnownDistance() {
        // ~111 km between 0,0 and 1,0
        let dist = haversine(lat1: 0, lon1: 0, lat2: 1, lon2: 0)
        XCTAssertEqual(dist, 111_195, accuracy: 200)
    }

    // MARK: - Initial bearing

    func testBearingNorth() {
        let brng = initialBearing(lat1: 0, lon1: 0, lat2: 1, lon2: 0)
        XCTAssertEqual(brng, 0, accuracy: 0.01)
    }

    func testBearingEast() {
        let brng = initialBearing(lat1: 0, lon1: 0, lat2: 0, lon2: 1)
        XCTAssertEqual(brng, 90, accuracy: 0.01)
    }
}
