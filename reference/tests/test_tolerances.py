from aerosquash.compare import compare_simplified_decoded

# Details:
# - Tolerance-based comparison to allow quantization error
from aerosquash.kinematic_dp import kinematic_dp
from aerosquash.polyline import decode_polyline, encode_polyline


def test_roundtrip_with_default_tolerances(small_flight):
    simplified = kinematic_dp(small_flight, epsilon=50.0)
    encoded = encode_polyline(simplified)
    decoded = decode_polyline(encoded)
    cmp = compare_simplified_decoded(simplified, decoded)
    assert cmp["ok"]
