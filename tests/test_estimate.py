from fastapi.testclient import TestClient
from api.estimate import app
client = TestClient(app)
def test_estimate():
    assert client.post("/api/estimate", json={"area":1000,"rate":2000}).json()["total"] == 2000000
def test_invalid():
    assert client.post("/api/estimate", json={"area":-1,"rate":2000}).status_code == 422
