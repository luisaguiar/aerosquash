def encode_polyline(points, units='feet'):
    """
    Extended Google Polyline encoding supporting 6D flight data.
    
    Uses differential encoding + variable-length integer + ASCII-safe
    characters. Course deltas wrap correctly (-180° to +180°).
    Output is URL-safe and extremely compact.
    
    Parameters
    ----------
    points : list of tuples
        Simplified [(lat, lng, alt, speed_kts, course_deg, time_s), ...]  # alt in specified units
    units : str
        'feet' (default) or 'meters' for altitude (affects scaling for precision)
    
    Returns
    -------
    str : encoded string (e.g. "_ocsF~btbM...")
    """
    FT_TO_M = 0.3048
    if units == 'feet':
        points = [(p[0], p[1], p[2] * FT_TO_M, p[3], p[4], p[5]) for p in points]  # Convert alt to meters
    
    def _encode_value(value):
        if value < 0:
            value = ~(value << 1)
        else:
            value = value << 1
        encoded = ''
        while value >= 0x20:
            encoded += chr((0x20 | (value & 0x1f)) + 63)
            value >>= 5
        encoded += chr(value + 63)
        return encoded
    
    def course_delta(new, old):
        delta = (new - old) % 360
        if delta > 180:
            delta -= 360
        return delta
    
    lat_lng_scale = 1e6  # Higher for better precision (~0.1m)
    alt_scale = 1e4  # 0.0001m for alt
    speed_scale = 1e5  # 0.00001 kts
    course_scale = 1e5  # 0.00001 deg
    time_scale = 1e4  # 0.0001 s
    
    encoded = ''
    last_lat, last_lng, last_alt, last_speed, last_course, last_time = 0, 0, 0, 0, 0, 0
    for lat, lng, alt, speed, course, time in points:
        d_lat = int(round((lat - last_lat) * lat_lng_scale))
        d_lng = int(round((lng - last_lng) * lat_lng_scale))
        d_alt = int(round((alt - last_alt) * alt_scale))
        d_speed = int(round((speed - last_speed) * speed_scale))
        d_course = int(round(course_delta(course, last_course) * course_scale))
        d_time = int(round((time - last_time) * time_scale))

        encoded += _encode_value(d_lat)
        encoded += _encode_value(d_lng)
        encoded += _encode_value(d_alt)
        encoded += _encode_value(d_speed)
        encoded += _encode_value(d_course)
        encoded += _encode_value(d_time)
        
        last_lat, last_lng, last_alt, last_speed, last_course, last_time = lat, lng, alt, speed, course, time
    return encoded

def decode_polyline(encoded, units='feet'):
    """
    Decode an extended Google Polyline string back to 6D flight points.
    
    Reverses the differential encoding, accumulating deltas to absolutes.
    Handles course wrapping and unit-specific altitude scaling.
    
    Parameters
    ----------
    encoded : str
        The encoded polyline string from encode_polyline.
    units : str
        'feet' (default) or 'meters' for output altitude units (must match encoding).
    
    Returns
    -------
    list of tuples : [(lat, lng, alt, speed_kts, course_deg, time_s), ...]  # alt in specified units
    """
    FT_TO_M = 0.3048
    
    def _decode_value(chars):
        index = 0
        value = 0
        shift = 0
        while index < len(chars):
            byte = ord(chars[index]) - 63
            value |= (byte & 0x1f) << shift
            shift += 5
            index += 1
            if not (byte & 0x20):
                break
        value = ~(value >> 1) if value & 1 else (value >> 1)
        return value, index
    
    lat_lng_scale = 1e6
    alt_scale = 1e4
    speed_scale = 1e5
    course_scale = 1e5
    time_scale = 1e4
    
    points = []
    index = 0
    lat, lng, alt, speed, course, time = 0.0, 0.0, 0.0, 0.0, 0.0, 0.0
    
    while index < len(encoded):
        d_lat, consumed = _decode_value(encoded[index:])
        index += consumed
        lat += d_lat / lat_lng_scale
        
        d_lng, consumed = _decode_value(encoded[index:])
        index += consumed
        lng += d_lng / lat_lng_scale
        
        d_alt, consumed = _decode_value(encoded[index:])
        index += consumed
        alt += d_alt / alt_scale
        
        d_speed, consumed = _decode_value(encoded[index:])
        index += consumed
        speed += d_speed / speed_scale
        
        d_course, consumed = _decode_value(encoded[index:])
        index += consumed
        course = (course + (d_course / course_scale)) % 360
        
        d_time, consumed = _decode_value(encoded[index:])
        index += consumed
        time += d_time / time_scale
        
        points.append((lat, lng, alt, speed, course, time))
    
    # Convert alt back to feet if requested
    if units == 'feet':
        points = [(p[0], p[1], p[2] / FT_TO_M, p[3], p[4], p[5]) for p in points]
    
    return points