from aerosquash.compare import compare_simplified_decoded

# Details:
# - Invariant properties after round-trip
# - Time strictly increasing, course in [0, 360), speed non-negative
# - Encoded string uses printable characters
from aerosquash.kinematic_dp import kinematic_dp
from aerosquash.polyline import decode_polyline, encode_polyline


def test_time_strictly_increasing_after_roundtrip(sample_points):
    simplified = kinematic_dp(sample_points, 50.0)
    decoded = decode_polyline(encode_polyline(simplified))
    times = [p[5] for p in decoded]
    assert all(t2 > t1 for t1, t2 in zip(times, times[1:]))


def test_course_in_range_after_roundtrip(sample_points):
    simplified = kinematic_dp(sample_points, 50.0)
    decoded = decode_polyline(encode_polyline(simplified))
    assert all(0.0 <= p[4] < 360.0 for p in decoded)


def test_speed_non_negative_after_roundtrip(sample_points):
    simplified = kinematic_dp(sample_points, 50.0)
    decoded = decode_polyline(encode_polyline(simplified))
    assert all(p[3] >= 0.0 for p in decoded)


def test_encoded_string_characters_are_printable(sample_points):
    simplified = kinematic_dp(sample_points, 50.0)
    encoded = encode_polyline(simplified)
    assert all(63 <= ord(ch) <= 126 for ch in encoded)


def test_compare_util_accepts_default_tolerances(sample_points):
    simplified = kinematic_dp(sample_points, 50.0)
    decoded = decode_polyline(encode_polyline(simplified))
    cmp = compare_simplified_decoded(simplified, decoded)
    assert cmp["ok"]
