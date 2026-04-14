def compare_simplified_decoded(
    simplified,
    decoded,
    *,
    tolerances=None,
    max_mismatches=5,
):
    """
    Compare simplified vs decoded 6D points with per-field tolerances.

    Returns a dict with ok flag, length check, max diffs, and sample mismatches.
    """
    default_tolerances = {
        "lat": 1e-5,
        "lng": 1e-5,
        "alt": 1e-2,
        "speed": 1e-4,
        "course": 1e-3,
        "time": 1e-4,
    }
    if tolerances:
        default_tolerances.update(tolerances)
    tolerances = default_tolerances

    fields = ("lat", "lng", "alt", "speed", "course", "time")

    def course_diff(a, b):
        delta = abs(a - b) % 360
        return min(delta, 360 - delta)

    length_match = len(simplified) == len(decoded)
    max_abs_diffs = {field: 0.0 for field in fields}
    mismatches = []

    for idx, (s_point, d_point) in enumerate(zip(simplified, decoded)):
        for field, s_val, d_val in zip(fields, s_point, d_point):
            diff = course_diff(s_val, d_val) if field == "course" else abs(s_val - d_val)
            if diff > max_abs_diffs[field]:
                max_abs_diffs[field] = diff
            if diff > tolerances[field] and len(mismatches) < max_mismatches:
                mismatches.append(
                    {
                        "index": idx,
                        "field": field,
                        "simplified": s_val,
                        "decoded": d_val,
                        "diff": diff,
                    }
                )

    ok = length_match and not mismatches
    return {
        "ok": ok,
        "length_match": length_match,
        "lengths": (len(simplified), len(decoded)),
        "max_abs_diffs": max_abs_diffs,
        "mismatches": mismatches,
    }
