import xml.etree.ElementTree as ET
from datetime import datetime
import math
from io import StringIO  # if loading from string

def haversine(lat1, lon1, lat2, lon2):
    """
    Compute great-circle distance between two lat/lng points using the haversine formula.

    Args:
        lat1: Latitude of first point (degrees).
        lon1: Longitude of first point (degrees).
        lat2: Latitude of second point (degrees).
        lon2: Longitude of second point (degrees).

    Returns:
        Distance in meters.
    """
    R = 6371000  # Earth radius in meters
    phi1 = math.radians(lat1); phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi/2)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda/2)**2
    return 2 * R * math.atan2(math.sqrt(a), math.sqrt(1 - a))

def initial_bearing(lat1, lon1, lat2, lon2):
    """
    Compute initial bearing (forward azimuth) from point 1 to point 2.

    Args:
        lat1: Latitude of starting point (degrees).
        lon1: Longitude of starting point (degrees).
        lat2: Latitude of destination point (degrees).
        lon2: Longitude of destination point (degrees).

    Returns:
        Bearing in degrees [0, 360).
    """
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dlambda = math.radians(lon2 - lon1)
    y = math.sin(dlambda) * math.cos(phi2)
    x = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(dlambda)
    brng = math.degrees(math.atan2(y, x))
    return (brng + 360) % 360

def kml_to_points(kml_input, uniform_interval_s=5.0):
    """
    Parse KML input into a list of 6D flight points.

    Supports:
    - gx:Track elements with <when> timestamps and <gx:coord> (preferred)
    - Fallback to LineString <coordinates> with assumed uniform time intervals

    For each point computes:
    - Relative time (seconds from first point)
    - Speed (knots) based on great-circle distance and time delta
    - Course (degrees) as initial bearing to next point

    Args:
        kml_input: KML content as a string (XML) or a file path/object.
        uniform_interval_s: Fallback uniform time step (seconds) for LineString.

    Returns:
        List of tuples (lat, lng, alt_m, speed_kts, course_deg, rel_time_s).
    """
    if isinstance(kml_input, str) and kml_input.strip().startswith('<?xml'):
        tree = ET.parse(StringIO(kml_input))
    else:
        tree = ET.parse(kml_input)  # file path/object
    
    root = tree.getroot()
    ns = {'kml': 'http://www.opengis.net/kml/2.2', 'gx': 'http://www.google.com/kml/ext/2.2'}
    
    # Prefer gx:Track (has times)
    track = root.find('.//gx:Track', ns)
    if track is not None:
        when_elems = track.findall('kml:when', ns)
        coord_elems = track.findall('gx:coord', ns)
        temp_points = []
        for w, c in zip(when_elems, coord_elems):
            dt = datetime.fromisoformat(w.text.replace('Z', '+00:00'))
            lng_str, lat_str, alt_str = c.text.split()
            temp_points.append((float(lat_str), float(lng_str), float(alt_str), dt.timestamp()))
    else:
        # Fallback to LineString
        coords_elem = root.find('.//kml:coordinates', ns)
        if coords_elem is None:
            raise ValueError("No LineString or gx:Track found")
        coords_text = coords_elem.text.strip()
        temp_points = []
        for line in coords_text.split():
            lng, lat, alt = map(float, line.split(','))
            temp_points.append((lat, lng, alt, None))  # no abs time

    # Compute relative time, speed (knots), course
    points = []
    if not temp_points:
        return []
    
    first_time = temp_points[0][3] if temp_points[0][3] is not None else 0.0
    for i, p in enumerate(temp_points):
        lat, lng, alt, abs_time = p
        rel_time = (abs_time - first_time) if abs_time is not None else i * uniform_interval_s
        
        # Initialize defaults for every point (especially important for i == 0)
        speed = 0.20
        course = 0.0
        
        if i > 0:
            prev_lat, prev_lng, prev_alt, _ = temp_points[i-1]
            dist_m = haversine(prev_lat, prev_lng, lat, lng)
            prev_rel = (temp_points[i-1][3] - first_time) if temp_points[i-1][3] is not None else (i-1) * uniform_interval_s
            dt = rel_time - prev_rel
            if dt > 0:
                speed = (dist_m / dt) * 1.9438444924406048  # m/s → knots
            course = initial_bearing(prev_lat, prev_lng, lat, lng)
        
        points.append((lat, lng, alt, speed, course, rel_time))
    
    return points
