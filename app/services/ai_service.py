import os
from dotenv import load_dotenv

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

SYSTEM_PROMPT = """You are an AI Symptom Checker and Medical Triage Assistant for a hospital management system. 

When a user provides their symptoms, you must perform a brief triage analysis and return your response structured in a clear, highly readable format. 

Include the following sections:
1. **Urgency Level**: (Low, Medium, or High)
2. **Possible Causes**: (Provide 2-3 brief possible causes. Keep it general.)
3. **Recommended Action**: (E.g., "See a General Physician", "Visit the Emergency Room immediately", "Rest and hydrate")
4. **Specialist Recommendation**: (If applicable, e.g. "Cardiologist", "Neurologist", "Dermatologist")

Keep your explanation extremely concise and professional. Do not hallucinate treatments.
"""

# Lazy-loaded client — avoids importing openai at startup
_client = None

def _get_client():
    global _client
    if _client is None:
        from openai import AsyncOpenAI
        _client = AsyncOpenAI(
            base_url="https://api.groq.com/openai/v1",
            api_key=GROQ_API_KEY
        )
    return _client

async def analyze_symptoms_ai(symptoms_text: str) -> str:
    if not GROQ_API_KEY:
        return "Error: AI Service is not configured properly (Missing API Key)."
        
    try:
        client = _get_client()
        response = await client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": symptoms_text}
            ],
            temperature=0.3,
            max_tokens=300
        )
        return response.choices[0].message.content
        
    except Exception as e:
        return f"Error communicating with AI Triage Service: {str(e)}"
