from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.services.ai_service import analyze_symptoms_ai
from app.core.security import get_current_user

router = APIRouter()

class SymptomRequest(BaseModel):
    symptoms: str

class TriageResponse(BaseModel):
    analysis: str
    disclaimer: str = "Disclaimer: This AI symptom checker is for informational purposes only. It is not a substitute for professional medical advice, diagnosis, or treatment. In a medical emergency, call your local emergency services immediately."

@router.post("/api/ai/symptom_checker", response_model=TriageResponse)
async def check_symptoms(request: SymptomRequest, current_user: dict = Depends(get_current_user)):
    """
    AI Symptom Checker via Groq.
    Takes a string of symptoms and returns an AI-generated triage analysis.
    User authentication is required.
    """
    if not request.symptoms or len(request.symptoms.strip()) < 5:
        raise HTTPException(status_code=400, detail="Please provide a more detailed description of your symptoms.")
        
    analysis_text = await analyze_symptoms_ai(request.symptoms)
    
    return TriageResponse(analysis=analysis_text)
