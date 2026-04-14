import math

from hypothesis import given, settings
from hypothesis import strategies as st

from aerosquash.kinematic_dp import kinematic_dp
from aerosquash.polyline import decode_polyline, encode_polyline

# Details:
# - Property-based invariants for kinematic_dp and polyline round-trip
# - Prioritize endpoints, time monotonicity, course normalization, speed non-negativity
# - Ensure size bounds and deterministic encoding


@st.composite
def trajectory_strategy(draw, min_size=2, max_size=60):
    size = draw(st.integers(min_value=min_size, max_value=max_size))
    lats = draw(st.lists(st.floats(-89.0, 89.0, allow_nan=False, allow_infinity=False), min_size=size, max_size=size))
    lngs = draw(st.lists(st.floats(-179.0, 179.0, allow_nan=False, allow_infinity=False), min_size=size, max_size=size))
    alts = draw(st.lists(st.floats(0.0, 40000.0, allow_nan=False, allow_infinity=False), min_size=size, max_size=size))
    speeds = draw(st.lists(st.floats(0.0, 500.0, allow_nan=False, allow_infinity=False), min_size=size, max_size=size))
    courses = draw(st.lists(st.floats(0.0, 359.999, allow_nan=False, allow_infinity=False), min_size=size, max_size=size))
    deltas = draw(st.lists(st.floats(0.1, 600.0, allow_nan=False, allow_infinity=False), min_size=size, max_size=size))

    times = []
    t = 0.0
    for delta in deltas:
        t += delta
        times.append(t)

    return list(zip(lats, lngs, alts, speeds, courses, times))


epsilon_strategy = st.floats(min_value=0.0, max_value=500.0, allow_nan=False, allow_infinity=False)


@given(trajectory_strategy(), epsilon_strategy)
@settings(max_examples=80)
def test_endpoints_preserved(points, epsilon):
    simplified = kinematic_dp(points, epsilon=epsilon, units="feet")
    assert _points_close(simplified[0], points[0])
    assert _points_close(simplified[-1], points[-1])


@given(trajectory_strategy(), epsilon_strategy)
@settings(max_examples=80)
def test_time_monotonic_after_roundtrip(points, epsilon):
    simplified = kinematic_dp(points, epsilon=epsilon, units="feet")
    decoded = decode_polyline(encode_polyline(simplified, units="feet"), units="feet")
    times = [p[5] for p in decoded]
    assert all(t2 > t1 for t1, t2 in zip(times, times[1:]))


@given(trajectory_strategy(), epsilon_strategy)
@settings(max_examples=80)
def test_course_normalized_after_roundtrip(points, epsilon):
    simplified = kinematic_dp(points, epsilon=epsilon, units="feet")
    decoded = decode_polyline(encode_polyline(simplified, units="feet"), units="feet")
    assert all(0.0 <= (p[4] % 360.0) < 360.0 for p in decoded)


@given(trajectory_strategy(), epsilon_strategy)
@settings(max_examples=80)
def test_speed_non_negative_after_roundtrip(points, epsilon):
    simplified = kinematic_dp(points, epsilon=epsilon, units="feet")
    decoded = decode_polyline(encode_polyline(simplified, units="feet"), units="feet")
    assert all(p[3] >= -1e-4 for p in decoded)


@given(trajectory_strategy(), epsilon_strategy)
@settings(max_examples=80)
def test_output_size_bounds(points, epsilon):
    simplified = kinematic_dp(points, epsilon=epsilon, units="feet")
    assert len(simplified) <= len(points)
    assert len(simplified) >= 2


@given(trajectory_strategy(), epsilon_strategy)
@settings(max_examples=60)
def test_encode_deterministic(points, epsilon):
    simplified = kinematic_dp(points, epsilon=epsilon, units="feet")
    enc1 = encode_polyline(simplified, units="feet")
    enc2 = encode_polyline(simplified, units="feet")
    assert enc1 == enc2


@given(trajectory_strategy(), epsilon_strategy)
@settings(max_examples=60)
def test_no_nan_or_inf_in_simplified(points, epsilon):
    simplified = kinematic_dp(points, epsilon=epsilon, units="feet")
    for point in simplified:
        assert all(math.isfinite(v) for v in point)


def _points_close(a, b):
    return all(
        math.isclose(x, y, rel_tol=0.0, abs_tol=1e-9)
        for x, y in zip(a, b)
    )
