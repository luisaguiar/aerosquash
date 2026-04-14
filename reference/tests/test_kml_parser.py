import math

# Details:
# - KML parsing fidelity for gx:Track and LineString
# - Reasonable speed/course derivation
# - Relative time starts at ~0

from aerosquash.kml_parser import kml_to_points


def test_kml_gx_track_parsing():
    kml = """<?xml version="1.0" encoding="UTF-8"?>
    <kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
      <Document><Placemark><gx:Track>
        <when>2020-01-01T00:00:00Z</when>
        <when>2020-01-01T00:00:10Z</when>
        <gx:coord>-122.0 37.0 100</gx:coord>
        <gx:coord>-122.001 37.001 110</gx:coord>
      </gx:Track></Placemark></Document>
    </kml>
    """
    points = kml_to_points(kml)
    assert len(points) == 2
    assert points[0][5] == 0.0
    assert points[1][5] == 10.0
    # First point has no predecessor — impl seeds speed/course with placeholder
    # defaults (matches Swift port for cross-port parity; see KMLParser.swift).
    assert points[0][3] == 0.20
    assert points[0][4] == 0.0
    # Subsequent points derive speed from haversine/Δt and course from bearing.
    assert points[1][3] > 0.0
    assert 0.0 <= points[1][4] < 360.0


def test_kml_linestring_parsing_uniform_interval():
    kml = """<?xml version="1.0" encoding="UTF-8"?>
    <kml xmlns="http://www.opengis.net/kml/2.2">
      <Document><Placemark>
        <LineString>
          <coordinates>
            -122.0,37.0,100
            -122.001,37.001,110
            -122.002,37.002,120
          </coordinates>
        </LineString>
      </Placemark></Document>
    </kml>
    """
    points = kml_to_points(kml, uniform_interval_s=5.0)
    assert len(points) == 3
    assert [p[5] for p in points] == [0.0, 5.0, 10.0]
    assert points[1][3] is not None
    assert points[2][3] is not None
    assert all(0.0 <= p[4] < 360.0 for p in points[1:])
    assert math.isclose(points[1][2], 110.0, abs_tol=1e-9)
