import math

def kinematic_dp(points, epsilon, min_speed_change=5, min_course_change=10, units='feet'):
    """
    Kinematic-aware Douglas-Peucker simplification for flight trajectories.
    
    Preserves points where the aircraft changes behavior significantly
    (speed, course, or spatial deviation) even if the pure perpendicular
    distance is small—perfect for pattern work, turns, and climb/descent.
    
    Parameters
    ----------
    points : list of tuples
        [(lat, lng, alt, speed_kts, course_deg, time_s), ...]  # alt in specified units
    epsilon : float
        Maximum allowed deviation in specified units (tune: 5-20 for patterns,
        50-100 for cruise)
    min_speed_change / min_course_change : float
        Thresholds that boost point retention (kinematic weighting)
    units : str
        'feet' (default) or 'meters' for epsilon and altitude
    
    Returns
    -------
    list of retained points (same format, with alt in original units)
    """
    if not points:
        return []
    if len(points) <= 2:
        return list(points)
    FT_TO_M = 0.3048  # feet to meters
    
    # Convert epsilon and alts to meters for consistent calc
    if units == 'feet':
        epsilon_m = epsilon * FT_TO_M
        points_m = [(p[0], p[1], p[2] * FT_TO_M, p[3], p[4], p[5]) for p in points]
    else:
        epsilon_m = epsilon
        points_m = points  # already in meters
    
    def perpendicular_distance(pt, line_start, line_end):
        SCALE_LAT = 111120.0  # meters per degree lat
        SCALE_LNG = SCALE_LAT * math.cos(math.radians(line_start[0]))  # Approx at start lat
        dx = (line_end[0] - line_start[0]) * SCALE_LAT
        dy = (line_end[1] - line_start[1]) * SCALE_LNG
        dz = line_end[2] - line_start[2]
        length = math.sqrt(dx**2 + dy**2 + dz**2)
        
        px = (pt[0] - line_start[0]) * SCALE_LAT
        py = (pt[1] - line_start[1]) * SCALE_LNG
        pz = pt[2] - line_start[2]
        
        if length == 0:
            return 0
        t = (px * dx + py * dy + pz * dz) / (length ** 2)
        t = max(0, min(1, t))
        proj_x, proj_y, proj_z = t * dx, t * dy, t * dz
        dist = math.sqrt((px - proj_x)**2 + (py - proj_y)**2 + (pz - proj_z)**2)
        return dist
    
    def kinematic_weight(pt, prev_pt):
        speed_delta = abs(pt[3] - prev_pt[3])
        course_delta = min(abs(pt[4] - prev_pt[4]), 360 - abs(pt[4] - prev_pt[4]))
        return 1 + (speed_delta / min_speed_change) + (course_delta / min_course_change)
    
    def recurse(start_idx, end_idx):
        if end_idx <= start_idx + 1:
            return []
        
        max_dist, max_idx = 0, -1
        for i in range(start_idx + 1, end_idx):
            dist = perpendicular_distance(points_m[i][:3], points_m[start_idx][:3], points_m[end_idx][:3])
            weighted_dist = dist * kinematic_weight(points_m[i], points_m[start_idx])
            if weighted_dist > max_dist:
                max_dist, max_idx = weighted_dist, i
        
        if max_dist <= epsilon_m:
            return []
        
        left = recurse(start_idx, max_idx)
        right = recurse(max_idx, end_idx)
        return left + [max_idx] + right
    
    interior_indices = recurse(0, len(points_m) - 1)
    indices = [0] + interior_indices + [len(points_m) - 1]
    simplified_m = [points_m[i] for i in sorted(set(indices))]
    
    # Convert alts back to original units
    if units == 'feet':
        simplified = [(p[0], p[1], p[2] / FT_TO_M, p[3], p[4], p[5]) for p in simplified_m]
    else:
        simplified = simplified_m
    
    return simplified
