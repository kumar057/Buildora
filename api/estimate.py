from fastapi import FastAPI
from pydantic import BaseModel, ConfigDict, Field

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


class Estimate(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)

    area: float = Field(gt=0, le=1_000_000)
    rate: float = Field(gt=0, le=1_000_000)
    floors: int = Field(default=1, ge=1, le=10)
    contingency: float = Field(default=0, ge=0, le=50)


@app.post("/api/estimate")
def estimate(data: Estimate):
    total = data.area * data.floors * data.rate * (1 + data.contingency / 100)
    return {"total": round(total, 2), "currency": "INR"}
