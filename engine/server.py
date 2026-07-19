from fastapi import FastAPI
from schemas import AdvisoryRequest
from advisory import get_irrigation_advisory

app = FastAPI()

@app.get("/health")
def get_health() :
    return {"API" : "the server is live"}

@app.post("/advisory")
def advisory(request: AdvisoryRequest):
    return get_irrigation_advisory(
        crop=request.crop,
        lat=request.lat,
        lon=request.lon,
        planting_date=request.planting_date,
    )
    