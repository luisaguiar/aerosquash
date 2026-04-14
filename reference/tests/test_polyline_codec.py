import math

# Details:
# - Round-trip encode/decode identity within tolerance
# - Determinism: same input yields same encoded string
# - Course wrapping correctness (e.g., 359 -> 1)
# - Zero/negative delta handling

import pytest

from aerosquash.compare import compare_simplified_decoded
from aerosquash.kinematic_dp import kinematic_dp
from aerosquash.polyline import decode_polyline, encode_polyline


@pytest.mark.parametrize("points", ["small_flight", "holding_pattern", "straight_line"])
def test_roundtrip_within_tolerance(points, request):
    points = request.getfixturevalue(points)
    simplified = kinematic_dp(points, 50.0)
    encoded = encode_polyline(simplified)
    decoded = decode_polyline(encoded)
    cmp = compare_simplified_decoded(simplified, decoded)
    assert cmp["ok"]


def test_encode_is_deterministic(sample_points):
    simplified = kinematic_dp(sample_points, 50.0)
    encoded_a = encode_polyline(simplified)
    encoded_b = encode_polyline(simplified)
    assert encoded_a == encoded_b


def _wrapped_course_delta(a, b):
    delta = (b - a) % 360
    if delta > 180:
        delta -= 360
    return delta


def test_course_wrapping_positive_delta():
    points = [
        (37.0, -122.0, 1000.0, 100.0, 359.0, 0.0),
        (37.00001, -122.0, 1001.0, 100.0, 1.0, 1.0),
    ]
    decoded = decode_polyline(encode_polyline(points))
    delta = _wrapped_course_delta(decoded[0][4], decoded[1][4])
    assert math.isclose(delta, 2.0, abs_tol=1e-6)


def test_course_wrapping_negative_delta():
    points = [
        (37.0, -122.0, 1000.0, 100.0, 1.0, 0.0),
        (37.00001, -122.0, 1001.0, 100.0, 359.0, 1.0),
    ]
    decoded = decode_polyline(encode_polyline(points))
    delta = _wrapped_course_delta(decoded[0][4], decoded[1][4])
    assert math.isclose(delta, -2.0, abs_tol=1e-6)


def test_negative_deltas_roundtrip():
    points = [
        (37.00002, -122.00002, 1100.0, 120.0, 45.0, 0.0),
        (37.00001, -122.00003, 1090.0, 115.0, 30.0, 2.0),
        (37.00000, -122.00004, 1085.0, 110.0, 15.0, 4.0),
    ]
    decoded = decode_polyline(encode_polyline(points))
    cmp = compare_simplified_decoded(points, decoded)
    assert cmp["ok"]
