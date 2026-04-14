import folium
from folium.plugins import TimestampedGeoJson, MiniMap
from datetime import datetime, timedelta
import numpy as np
import plotly.graph_objects as go
from io import StringIO
from urllib.parse import quote
from sample_dataset_eps1000 import sample_dataset

# Unit selection for altitude display/plotting
ALTITUDE_UNIT = 'ft'  # 'ft' or 'm'

# Sample data (replace with your sample_dataset or parsed KML)
data = sample_dataset  # list of (lat, lng, alt_m, speed_kts, course_deg, time_s)

# Clean data: Handle None speeds/courses (e.g., set to 0 or interpolate if needed)
clean_data = []
for p in data:
    lat, lng, alt, speed, course, t = p
    speed = speed or 0
    course = course or 0
    clean_data.append((lat, lng, alt, speed, course, t))

# Extract for mapping
coords = [[p[0], p[1]] for p in clean_data]  # [[lat, lng]] for PolyLine
alts_m = [p[2] for p in clean_data]
speeds = [p[3] for p in clean_data]
courses = [p[4] for p in clean_data]
rel_times = [p[5] for p in clean_data]  # relative seconds
base_time = datetime(2024, 1, 1)  # Arbitrary base for ISO
times = [base_time + timedelta(seconds=t) for t in rel_times]

if ALTITUDE_UNIT.lower() == 'ft':
    alt_label = 'Altitude (ft)'
    alt_display = [a * 3.28084 for a in alts_m]
    alt_unit_short = 'ft'
else:
    alt_label = 'Altitude (m)'
    alt_display = alts_m
    alt_unit_short = 'm'

# Map centered on data, use reliable tiles
m = folium.Map(
    location=[np.mean([p[0] for p in clean_data]), np.mean([p[1] for p in clean_data])],
    zoom_start=14,
    tiles='OpenStreetMap'
)

# Add Font Awesome for icons (airplane)
m.get_root().html.add_child(folium.Element('<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/4.7.0/css/font-awesome.min.css">'))

# Dual-stroke path for overlap readability (outline + translucent core)
folium.PolyLine(
    coords,
    color='#111111',
    weight=7,
    opacity=0.25
).add_to(m)
folium.PolyLine(
    coords,
    color='#2b6cb0',
    weight=4,
    opacity=0.45
).add_to(m)

def plane_icon_url(rotation_deg, color='#1f77b4'):
    svg = (
        "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='-16 -16 32 32'>"
        f"<g transform='rotate({rotation_deg})'>"
        "<path d='M 0 -12 L 3 0 L 0 2 L -3 0 Z' fill='{color}'/>"
        "<rect x='-1' y='0' width='2' height='10' fill='{color}'/>"
        "<path d='M 0 10 L 6 14 L 0 12 L -6 14 Z' fill='{color}'/>"
        "</g></svg>"
    ).format(color=color)
    return "data:image/svg+xml;utf8," + quote(svg)


# Timestamped points with rotating aircraft icon (single visible at a time)
features = []
for i, p in enumerate(clean_data):
    rotation = courses[i] - 90  # Adjust for icon pointing (FA plane points right, rotate to north=0)
    icon_url = plane_icon_url(rotation)
    feature = {
        'type': 'Feature',
        'geometry': {'type': 'Point', 'coordinates': [p[1], p[0]]},  # [lng, lat]
        'properties': {
            'times': [times[i].isoformat()],
            'popup': f"Time: {times[i].strftime('%H:%M:%S')}<br>Alt: {alt_display[i]:.1f}{alt_unit_short}<br>Speed: {speeds[i]:.1f}kts<br>Course: {courses[i]:.1f}°",
            'icon': 'marker',
            'iconstyle': {
                'iconUrl': icon_url,
                'iconSize': [24, 24],
                'iconAnchor': [12, 12],
            },
        }
    }
    features.append(feature)

TimestampedGeoJson(
    {
        'type': 'FeatureCollection',
        'features': features
    },
    period='PT1S',  # Step every 1s (adjust to data rate)
    duration='PT0S',  # Immediate fade: only current icon visible (simulates single moving icon)
    add_last_point=False,  # Don't keep final point
    auto_play=False,
    loop=False,
    max_speed=50,
    loop_button=True,
    date_options='HH:mm:ss'  # Time format in slider
).add_to(m)

# Add minimap
MiniMap().add_to(m)

# Interactive Plotly chart embedded in page and synced to playback
fig = go.Figure()

fig.add_trace(go.Scatter(x=rel_times, y=alt_display, mode='lines', name=alt_label, line=dict(color='blue')))
fig.add_trace(go.Scatter(x=rel_times, y=speeds, mode='lines', name='Speed (kts)', yaxis='y2', line=dict(color='red')))
fig.add_trace(go.Scatter(x=[rel_times[0]], y=[alt_display[0]], mode='markers', name='Altitude Cursor', marker=dict(color='blue', size=10)))
fig.add_trace(go.Scatter(x=[rel_times[0]], y=[speeds[0]], mode='markers', name='Speed Cursor', yaxis='y2', marker=dict(color='red', size=10)))

fig.update_layout(
    title='Flight Profile',
    xaxis_title='Time (s)',
    yaxis_title=alt_label,
    yaxis2=dict(title='Speed (kts)', overlaying='y', side='right'),
    height=320,
    margin=dict(l=50, r=50, t=40, b=40),
    hovermode='x unified',
    shapes=[
        dict(
            type='line',
            x0=rel_times[0],
            x1=rel_times[0],
            y0=0,
            y1=1,
            xref='x',
            yref='paper',
            line=dict(color='rgba(0,0,0,0.6)', width=2, dash='dot')
        )
    ]
)

# Embed Plotly chart beneath the map
profile_div_id = 'flight-profile'
buf = StringIO()
fig.write_html(buf, full_html=False, include_plotlyjs='cdn', div_id=profile_div_id)
chart_html = buf.getvalue()

map_id = m.get_name()
css = f"""
<style>
  html, body {{
    height: 100%;
    margin: 0;
  }}
  #{map_id} {{
    height: 62%;
  }}
  #profile-container {{
    height: 38%;
    padding: 10px 20px 20px 20px;
    box-sizing: border-box;
  }}
  #profile-container .plotly-graph-div {{
    height: 100% !important;
  }}
</style>
"""
m.get_root().header.add_child(folium.Element(css))

profile_html = f"""
<div id="profile-container">
  {chart_html}
</div>
"""
m.get_root().html.add_child(folium.Element(profile_html))

# Sync Plotly cursor with playback time
epoch_ms = [int(t.timestamp() * 1000) for t in times]
sync_js = f"""
window.addEventListener('load', function() {{
  const map = {map_id};
  const profileDiv = document.getElementById('{profile_div_id}');
  const epochMs = {epoch_ms};
  const relTimes = {rel_times};
  const alts = {alt_display};
  const speeds = {speeds};
  const lats = { [c[0] for c in coords] };
  const lngs = { [c[1] for c in coords] };
  const courses = {courses};

  function normalizeTimeMs(t) {{
    if (typeof t === 'number') {{
      return t;
    }}
    if (t && typeof t.getTime === 'function') {{
      return t.getTime();
    }}
    return Date.parse(t);
  }}

  function nearestIndex(t) {{
    const tMs = normalizeTimeMs(t);
    let bestIdx = 0;
    let bestDiff = Math.abs(epochMs[0] - tMs);
    for (let i = 1; i < epochMs.length; i++) {{
      const diff = Math.abs(epochMs[i] - tMs);
      if (diff < bestDiff) {{
        bestDiff = diff;
        bestIdx = i;
      }}
    }}
    return bestIdx;
  }}

  function planeHtml(rotationDeg) {{
    return `
      <div style="width:24px;height:24px;transform: rotate(${{rotationDeg}}deg);">
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="-12 -12 24 24">
          <g>
            <path d="M 0 -10 L 2 0 L 0 2 L -2 0 Z" fill="#1f77b4"/>
            <rect x="-1" y="0" width="2" height="8" fill="#1f77b4"/>
            <path d="M 0 8 L 5 11 L 0 9 L -5 11 Z" fill="#1f77b4"/>
          </g>
        </svg>
      </div>`;
  }}

  const planeIcon = L.divIcon({{
    html: planeHtml(courses[0] - 90),
    className: '',
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  }});
  const planeMarker = L.marker([lats[0], lngs[0]], {{ icon: planeIcon }}).addTo(map);
  const dotMarker = L.circleMarker([lats[0], lngs[0]], {{
    radius: 5,
    color: '#111',
    weight: 2,
    fillColor: '#1f77b4',
    fillOpacity: 0.9
  }}).addTo(map);
  let lastTimeMs = null;

  function updateAtTime(t) {{
    const idx = nearestIndex(t);
    planeMarker.setLatLng([lats[idx], lngs[idx]]);
    planeMarker.setIcon(L.divIcon({{
      html: planeHtml(courses[idx] - 90),
      className: '',
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    }}));
    dotMarker.setLatLng([lats[idx], lngs[idx]]);
    if (window.Plotly && profileDiv) {{
      Plotly.restyle(profileDiv, {{ x: [[relTimes[idx]]], y: [[alts[idx]]] }}, [2]);
      Plotly.restyle(profileDiv, {{ x: [[relTimes[idx]]], y: [[speeds[idx]]] }}, [3]);
      Plotly.relayout(profileDiv, {{ 'shapes[0].x0': relTimes[idx], 'shapes[0].x1': relTimes[idx] }});
    }}
    lastTimeMs = normalizeTimeMs(t);
  }}

  function hookTime() {{
    if (!map || !map.timeDimension) {{
      return false;
    }}
    map.timeDimension.on('timechange', function(e) {{
      updateAtTime(e.time);
    }});
    const current = map.timeDimension.getCurrentTime ? map.timeDimension.getCurrentTime() : epochMs[0];
    updateAtTime(current);
    setInterval(function() {{
      if (!map.timeDimension || !map.timeDimension.getCurrentTime) {{
        return;
      }}
      const t = map.timeDimension.getCurrentTime();
      if (t !== null && t !== undefined && t !== lastTimeMs) {{
        updateAtTime(t);
      }}
    }}, 200);
    return true;
  }}

  if (!hookTime()) {{
    const retry = setInterval(function() {{
      if (hookTime()) {{
        clearInterval(retry);
      }}
    }}, 200);
  }}
}});
"""
m.get_root().script.add_child(folium.Element(sync_js))

m.save('flight_map_with_profile.html')  # Open in browser; embedded chart synced to playback
