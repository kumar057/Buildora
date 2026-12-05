from fastapi import FastAPI
from pydantic import BaseModel, Field
app = FastAPI()
class Estimate(BaseModel):
    area: float = Field(gt=0, le=1000000)
    rate: float = Field(gt=0, le=1000000)
@app.post("/api/estimate")
def estimate(data: Estimate):
    return {"total": round(data.area * data.rate, 2), "currency": "INR"}
