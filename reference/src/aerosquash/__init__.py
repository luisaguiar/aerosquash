"""
AeroSquash - Kinematic-aware flight trajectory compression for aviation.

Lightweight library that simplifies and compresses flight paths (lat/lng/alt/speed/course/time)
while preserving kinematic features like turns and climbs.
"""

from .kinematic_dp import kinematic_dp
from .polyline import encode_polyline, decode_polyline
from .kml_parser import kml_to_points, haversine, initial_bearing
from .compare import compare_simplified_decoded

__version__ = "0.1.0"
__all__ = [
    "kinematic_dp",
    "encode_polyline",
    "decode_polyline",
    "kml_to_points",
    "compare_simplified_decoded",
    "haversine",
    "initial_bearing",
]
