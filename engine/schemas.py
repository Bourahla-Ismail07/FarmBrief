from pydantic import BaseModel

class AdvisoryRequest(BaseModel) :
    crop : str
    lat : float
    lon : float
    planting_date : str