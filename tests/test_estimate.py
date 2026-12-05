from fastapi.testclient import TestClient

from api.estimate import app

client = TestClient(app)


def test_estimate():
    assert client.post("/api/estimate", json={"area": 1000, "rate": 2000}).json()["total"] == 2000000


def test_floors_and_contingency():
    body = {"area": 1500, "rate": 2200, "floors": 2, "contingency": 5}
    assert client.post("/api/estimate", json=body).json()["total"] == 6930000


def test_invalid():
    for body in ({"area": -1, "rate": 2000}, {"area": 1, "rate": 1, "floors": 99}, {}):
        assert client.post("/api/estimate", json=body).status_code == 422
