import math

# Details:
# - Basic monotonicity / endpoint preservation
# - Kinematic retention (sharp turn or speed change)
# - Epsilon scaling (0 vs very large)
# - Units conversion consistency

import pytest

from aerosquash.kinematic_dp import kinematic_dp


def test_endpoints_always_preserved(sample_points):
    simplified = kinematic_dp(sample_points, epsilon=100.0)
    assert simplified[0] == sample_points[0]
    assert simplified[-1] == sample_points[-1]


def test_output_time_strictly_increasing(sample_points):
    simplified = kinematic_dp(sample_points, epsilon=50.0)
    times = [p[5] for p in simplified]
    assert all(t2 > t1 for t1, t2 in zip(times, times[1:]))


def test_no_duplicate_consecutive_points(sample_points):
    simplified = kinematic_dp(sample_points, epsilon=50.0)
    assert all(a != b for a, b in zip(simplified, simplified[1:]))


def test_constant_straight_line_simplifies_to_endpoints(straight_line):
    simplified = kinematic_dp(straight_line, epsilon=0.1)
    assert simplified == [straight_line[0], straight_line[-1]]


def test_epsilon_zero_keeps_zigzag():
    points = [
        (37.0, -122.0, 1000.0, 60.0, 0.0, 0.0),
        (37.00001, -122.00002, 1001.0, 60.0, 5.0, 1.0),
        (37.00002, -122.0, 1002.0, 60.0, 0.0, 2.0),
        (37.00003, -122.00002, 1003.0, 60.0, 5.0, 3.0),
        (37.00004, -122.0, 1004.0, 60.0, 0.0, 4.0),
    ]
    simplified = kinematic_dp(points, epsilon=0.0)
    assert simplified == points


def test_large_epsilon_keeps_only_endpoints(sample_points):
    simplified = kinematic_dp(sample_points, epsilon=1e6)
    assert simplified == [sample_points[0], sample_points[-1]]


def test_kinematic_retention_for_speed_and_course_change():
    start = (37.0, -122.0, 1000.0, 100.0, 0.0, 0.0)
    mid = (37.000009, -122.000005, 1000.0, 600.0, 180.0, 5.0)
    end = (37.000018, -122.000018, 1000.0, 100.0, 180.0, 10.0)
    points = [start, mid, end]
    simplified = kinematic_dp(points, epsilon=50.0)
    assert simplified == points


def test_units_conversion_consistency(sample_points):
    ft_to_m = 0.3048
    points_m = [
        (p[0], p[1], p[2] * ft_to_m, p[3], p[4], p[5]) for p in sample_points
    ]
    simplified_ft = kinematic_dp(sample_points, epsilon=1000.0, units="feet")
    simplified_m = kinematic_dp(points_m, epsilon=1000.0 * ft_to_m, units="meters")

    assert len(simplified_ft) == len(simplified_m)
    for ft_point, m_point in zip(simplified_ft, simplified_m):
        assert math.isclose(ft_point[0], m_point[0], rel_tol=0, abs_tol=1e-9)
        assert math.isclose(ft_point[1], m_point[1], rel_tol=0, abs_tol=1e-9)
        assert math.isclose(ft_point[3], m_point[3], rel_tol=0, abs_tol=1e-9)
        assert math.isclose(ft_point[4], m_point[4], rel_tol=0, abs_tol=1e-9)
        assert math.isclose(ft_point[5], m_point[5], rel_tol=0, abs_tol=1e-9)
        assert math.isclose(ft_point[2] * ft_to_m, m_point[2], rel_tol=0, abs_tol=1e-6)
