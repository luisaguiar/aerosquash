#!/usr/bin/env python3
import json
import sys
from pathlib import Path

# Add reference directory to path for src access
sys.path.insert(0, str(Path(__file__).parent.parent))

from src.aerosquash.kml_parser import kml_to_points


def main() -> None:
    kml_path = sys.argv[1] if len(sys.argv) > 1 else "flight.kml"
    output_path = sys.argv[2] if len(sys.argv) > 2 else "kml-points.json"
    points = kml_to_points(kml_path)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(points, f, indent=2)
    print(f"Wrote {len(points)} points to {output_path}")


if __name__ == "__main__":
    main()
