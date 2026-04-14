"""
Shared golden round-trip tester for AeroSquash implementations.

Currently Python-only driver — ports should either:
  1. Call this script via subprocess and parse JSONL output, or
  2. Re-implement the same checks using the same tolerances & logic.

Goal: one definition of "correct enough" that all languages must match.
"""

import json
import sys
from pathlib import Path
from typing import List, Tuple, Dict, Any

# ─── Add reference package to path ───
sys.path.insert(0, str(Path(__file__).parent.parent / "reference"))

# ─── Adjust these imports to match your reference package structure ───

from src.aerosquash.kinematic_dp import kinematic_dp
from src.aerosquash.polyline import encode_polyline, decode_polyline

# ─── Tolerances ──────────────────────────────────────────────────────────────
# These MUST match the values used in compare_utils.py
TOLERANCES = {
    "lat":   1e-5,     # ~1 meter at equator
    "lng":   1e-5,
    "alt":   0.03,     # 0.03 unit (ft or m)
    "speed": 5e-4,     # 0.0005 kt
    "course": 5e-3,    # 0.005°
    "time":  1e-4,     # 0.0001 s
}

MAX_MISMATCHES_TO_REPORT = 8

Point = Tuple[float, float, float, float, float, float]  # lat, lng, alt, speed, course, time


def course_diff(a: float, b: float) -> float:
    delta = abs(a - b) % 360
    return min(delta, 360 - delta)


def compare_points(
    simplified: List[Point],
    decoded: List[Point],
    tolerances: Dict[str, float],
    max_report: int = MAX_MISMATCHES_TO_REPORT
) -> Dict[str, Any]:
    """Compare two lists of 6D points. Returns structured result."""
    if len(simplified) != len(decoded):
        return {
            "ok": False,
            "reason": "length mismatch",
            "lengths": (len(simplified), len(decoded)),
            "max_diffs": {},
            "mismatches": []
        }

    fields = ["lat", "lng", "alt", "speed", "course", "time"]
    max_diffs = {f: 0.0 for f in fields}
    mismatches = []

    for i, (s, d) in enumerate(zip(simplified, decoded)):
        for j, field in enumerate(fields):
            if field == "course":
                diff = course_diff(s[j], d[j])
            else:
                diff = abs(s[j] - d[j])

            if diff > max_diffs[field]:
                max_diffs[field] = diff

            if diff > tolerances[field] and len(mismatches) < max_report:
                mismatches.append({
                    "index": i,
                    "field": field,
                    "simplified": s[j],
                    "decoded": d[j],
                    "diff": diff
                })

    ok = len(mismatches) == 0
    return {
        "ok": ok,
        "length_match": True,
        "max_abs_diffs": {k: round(v, 8) for k, v in max_diffs.items()},
        "mismatches": mismatches,
        "n_mismatches": len(mismatches),
    }


def run_golden_test(
    test_name: str,
    original_points: List[Point],
    epsilon: float,
    units: str = "feet",
    min_speed_change: float = 5.0,
    min_course_change: float = 10.0,
    verbose: bool = False
) -> Dict[str, Any]:
    """Run one test case through reference implementation."""
    # 1. Simplify
    simplified = kinematic_dp(
        points=original_points,
        epsilon=epsilon,
        min_speed_change=min_speed_change,
        min_course_change=min_course_change,
        units=units
    )

    # 2. Encode
    encoded = encode_polyline(simplified, units=units)

    # 3. Decode
    decoded = decode_polyline(encoded, units=units)

    # 4. Compare simplified vs decoded
    cmp_result = compare_points(simplified, decoded, TOLERANCES)

    result = {
        "test_name": test_name,
        "epsilon": epsilon,
        "units": units,
        "original_count": len(original_points),
        "simplified_count": len(simplified),
        "ok": cmp_result["ok"],
        "comparison": cmp_result,
        "encoded_length": len(encoded),
        # Optional: include short snippet for debugging
        "encoded_preview": encoded[:60] + "…" if len(encoded) > 60 else encoded,
    }

    if verbose and not cmp_result["ok"]:
        print(f"Failures in {test_name}:")
        for m in cmp_result["mismatches"][:4]:
            print(f"  idx {m['index']} | {m['field']:6} | diff {m['diff']:.6f}")

    return result


def main():
    # ─── Discover test vectors ───────────────────────────────────────────────
    vector_dir = Path(__file__).parent.parent / "spec" / "test_vectors"
    test_files = list(vector_dir.glob("*.py"))

    if not test_files:
        print("No test vectors found in spec/test_vectors/*.py", file=sys.stderr)
        sys.exit(1)

    results = []
    all_ok = True

    for vec_path in sorted(test_files):
        name = vec_path.stem

        # Load the sample_dataset variable (assumes file defines `sample_dataset = [...]`)
        namespace = {}
        exec(vec_path.read_text(encoding="utf-8"), namespace)
        points = namespace.get("sample_dataset")

        if not points or not isinstance(points, list) or len(points) == 0:
            print(f"Skipping {name}: no valid 'sample_dataset' list found")
            continue

        # You can later add per-file metadata (epsilon, units, etc.)
        # For now we hard-code a few interesting epsilons
        for eps in [10.0, 50.0, 150.0]:
            test_id = f"{name}_eps{int(eps)}"
            r = run_golden_test(
                test_name=test_id,
                original_points=points,
                epsilon=eps,
                units="feet",
                verbose=True
            )
            results.append(r)
            all_ok = all_ok and r["ok"]

    # ─── Output ──────────────────────────────────────────────────────────────
    print(json.dumps({
        "summary": {
            "total_tests": len(results),
            "passed": sum(1 for r in results if r["ok"]),
            "failed": sum(1 for r in results if not r["ok"]),
        },
        "results": results
    }, indent=2))

    sys.exit(0 if all_ok else 1)


if __name__ == "__main__":
    main()