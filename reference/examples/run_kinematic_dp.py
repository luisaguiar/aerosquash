#!/usr/bin/env python3
import sys
from pathlib import Path

# Add project root to path for test-vectors access
project_root = Path(__file__).parent.parent.parent
sys.path.insert(0, str(project_root))
sys.path.insert(0, str(Path(__file__).parent.parent))  # reference directory

from src.aerosquash.kinematic_dp import kinematic_dp
from src.aerosquash.polyline import encode_polyline, decode_polyline
from src.aerosquash.compare import compare_simplified_decoded
from spec.test_vectors.flight_pattern_eps1000m import sample_dataset


def main() -> None:
    simplified = kinematic_dp(sample_dataset, epsilon=32)  # Low for precision
    print(simplified)  # Would retain key turn points

    encoded = encode_polyline(simplified, units='feet')
    print(encoded)  # Compact string with time deltas
    
    ###

    decoded = decode_polyline(encoded, units='feet')
    print(decoded)  # Should match original (with floating-point precision)
    
    comparison = compare_simplified_decoded(simplified, decoded)
    print(comparison)


if __name__ == "__main__":
    main()
