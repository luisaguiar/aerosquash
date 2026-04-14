import json
import sys
from pathlib import Path

import pytest


REFERENCE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = Path(__file__).resolve().parent / "data"

sys.path.insert(0, str(REFERENCE_ROOT / "src"))


def _load_vector(name):
    vector_path = REPO_ROOT / "spec" / "test_vectors" / f"{name}.py"
    namespace = {}
    namespace["__file__"] = str(vector_path)
    exec(vector_path.read_text(encoding="utf-8"), namespace)
    return namespace.get("sample_dataset")


@pytest.fixture()
def tiny_flight():
    return json.loads((DATA_DIR / "tiny_flight.json").read_text(encoding="utf-8"))


@pytest.fixture()
def small_flight(tiny_flight):
    return tiny_flight


@pytest.fixture()
def holding_pattern():
    return [
        (37.00000, -122.00000, 1000.0, 80.0, 0.0, 0.0),
        (37.00010, -122.00020, 1010.0, 78.0, 45.0, 5.0),
        (37.00020, -122.00010, 1015.0, 76.0, 90.0, 10.0),
        (37.00010, -122.00000, 1012.0, 74.0, 180.0, 15.0),
        (37.00000, -122.00010, 1008.0, 72.0, 270.0, 20.0),
        (37.00000, -122.00000, 1005.0, 70.0, 0.0, 25.0),
    ]


@pytest.fixture()
def straight_line():
    return [
        (37.0, -122.0, 1000.0, 90.0, 0.0, 0.0),
        (37.00010, -122.0, 1002.0, 90.0, 0.0, 5.0),
        (37.00020, -122.0, 1004.0, 90.0, 0.0, 10.0),
        (37.00030, -122.0, 1006.0, 90.0, 0.0, 15.0),
    ]


@pytest.fixture()
def sample_points():
    return [
        (37.00000, -122.00000, 1000.0, 60.0, 0.0, 0.0),
        (37.00005, -122.00002, 1010.0, 62.0, 5.0, 4.0),
        (37.00010, -122.00005, 1020.0, 64.0, 10.0, 8.0),
        (37.00020, -122.00008, 1030.0, 63.0, 15.0, 12.0),
        (37.00030, -122.00010, 1040.0, 62.0, 20.0, 16.0),
    ]


@pytest.fixture()
def flight_pattern_eps100m():
    return _load_vector("flight_pattern_eps100m")


@pytest.fixture()
def flight_pattern_eps1000m():
    return _load_vector("flight_pattern_eps1000m")
