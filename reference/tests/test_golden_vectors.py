from aerosquash.kinematic_dp import kinematic_dp

# Details:
# - Golden / regression checks against known-good outputs
# - Representative datasets and epsilons
from aerosquash.polyline import encode_polyline


TINY_FLIGHT_EPS0_ENCODED = (
    "_shqeA~fhugF_c`yD_sdpH??S?_pz@_seK_qo]_pRSR_pz@_seK_qo]_pRSR"
    "_pz@_ibE_c`|@_pRS?_pz@??_pR"
)


def test_golden_tiny_flight_eps0(tiny_flight):
    simplified = kinematic_dp(tiny_flight, epsilon=0.0)
    assert len(simplified) == 5
    encoded = encode_polyline(simplified)
    assert encoded == TINY_FLIGHT_EPS0_ENCODED


def test_golden_flight_pattern_eps100m_eps150(flight_pattern_eps100m):
    simplified = kinematic_dp(flight_pattern_eps100m, epsilon=150.0, units="feet")
    encoded = encode_polyline(simplified, units="feet")
    assert len(simplified) == 128
    assert len(encoded) == 2878


def test_golden_flight_pattern_eps1000m_eps50(flight_pattern_eps1000m):
    simplified = kinematic_dp(flight_pattern_eps1000m, epsilon=50.0, units="feet")
    encoded = encode_polyline(simplified, units="feet")
    assert len(simplified) == 49
    assert len(encoded) == 1149
