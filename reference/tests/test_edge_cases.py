from aerosquash.kinematic_dp import kinematic_dp

# Details:
# - Empty / single / two-point inputs
# - Empty polyline encode/decode
from aerosquash.polyline import decode_polyline, encode_polyline


def test_empty_points():
    assert kinematic_dp([], epsilon=10.0) == []


def test_single_point():
    point = (37.0, -122.0, 1000.0, 0.0, 0.0, 0.0)
    assert kinematic_dp([point], epsilon=10.0) == [point]


def test_two_points():
    points = [
        (37.0, -122.0, 1000.0, 0.0, 0.0, 0.0),
        (37.00001, -122.0, 1000.0, 10.0, 0.0, 1.0),
    ]
    assert kinematic_dp(points, epsilon=10.0) == points


def test_encode_decode_empty_polyline():
    encoded = encode_polyline([])
    assert encoded == ""
    assert decode_polyline(encoded) == []
