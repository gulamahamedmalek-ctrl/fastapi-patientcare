from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from app.core.database import patients_collection
from app.core.security import get_current_staff
from bson import ObjectId
import traceback

# ALL heavy imports (numpy, cv2, PIL, DeepFace) are LAZY — loaded only when endpoints are called.
# This cuts startup time from ~12s to <1s.

router = APIRouter()

_deepface = None
_deepface_checked = False

def _get_deepface():
    """Lazy-load DeepFace + TensorFlow only when actually needed."""
    global _deepface, _deepface_checked
    if not _deepface_checked:
        _deepface_checked = True
        try:
            from deepface import DeepFace
            _deepface = DeepFace
        except Exception:
            _deepface = None
    return _deepface

async def process_image_for_faces(upload_file: UploadFile):
    import numpy as np
    import io
    from PIL import Image

    if not upload_file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image.")

    content = await upload_file.read()
    try:
        image = Image.open(io.BytesIO(content))
        image = image.convert('RGB')
        img_array = np.array(image)
        img_bgr = img_array[:, :, ::-1].copy()
        return img_bgr
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid image format: {str(e)}")


def cosine_similarity(v1, v2):
    import numpy as np
    dot_product = np.dot(v1, v2)
    norm_v1 = np.linalg.norm(v1)
    norm_v2 = np.linalg.norm(v2)
    return dot_product / (norm_v1 * norm_v2)


@router.post("/api/patients/{patient_id}/register_face")
async def register_patient_face(
    patient_id: str,
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_staff)
):
    DeepFace = _get_deepface()
    if DeepFace is None:
        raise HTTPException(status_code=503, detail="Face recognition module (DeepFace) is not installed correctly.")
        
    try:
        patient = await patients_collection.find_one({"_id": ObjectId(patient_id)})
        if not patient:
            raise HTTPException(status_code=404, detail="Patient not found.")
            
        img_bgr = await process_image_for_faces(file)
        
        try:
            embedding_objs = DeepFace.represent(img_path=img_bgr, model_name="Facenet", enforce_detection=True)
        except ValueError as e:
            if "Face could not be detected" in str(e):
                raise HTTPException(status_code=400, detail="No face detected in the image. Please provide a clear front-facing photo.")
            raise e
        
        if len(embedding_objs) > 1:
            raise HTTPException(status_code=400, detail=f"Multiple faces ({len(embedding_objs)}) detected. Please provide an image with exactly one face.")
            
        face_encoding = embedding_objs[0]["embedding"]
        
        await patients_collection.update_one(
            {"_id": ObjectId(patient_id)},
            {"$set": {"face_encoding": face_encoding}}
        )
        
        return {"message": "Face registered successfully."}
        
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Error processing image: {str(e)}")

@router.post("/api/patients/recognize")
async def recognize_patient(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_staff)
):
    import numpy as np
    DeepFace = _get_deepface()
    if DeepFace is None:
        raise HTTPException(status_code=503, detail="Face recognition module (DeepFace) is not installed correctly.")
        
    try:
        img_bgr = await process_image_for_faces(file)
        
        try:
            embedding_objs = DeepFace.represent(img_path=img_bgr, model_name="Facenet", enforce_detection=True)
        except ValueError as e:
             if "Face could not be detected" in str(e):
                raise HTTPException(status_code=400, detail="No face detected in the image.")
             raise e
             
        if len(embedding_objs) > 1:
            raise HTTPException(status_code=400, detail="Multiple faces detected. Please provide an image with exactly one face.")
            
        unknown_encoding = np.array(embedding_objs[0]["embedding"])
        
        cursor = patients_collection.find({"face_encoding": {"$exists": True}})
        patients = await cursor.to_list(length=1000)
        
        if not patients:
            raise HTTPException(status_code=404, detail="No patients have registered faces yet.")
            
        best_match = None
        highest_similarity = -1
        SIMILARITY_THRESHOLD = 0.70 
        
        for p in patients:
            known_encoding = np.array(p["face_encoding"])
            similarity = cosine_similarity(known_encoding, unknown_encoding)
            
            if similarity > highest_similarity:
                highest_similarity = similarity
                best_match = p
                
        if best_match and highest_similarity >= SIMILARITY_THRESHOLD:
            best_match["_id"] = str(best_match["_id"])
            if "face_encoding" in best_match:
                del best_match["face_encoding"]
                
            return {
                "message": "Patient recognized.",
                "patient": best_match,
                "confidence": round(float(highest_similarity) * 100, 2)
            }
            
        raise HTTPException(status_code=404, detail="Face not recognized in the database.")
        
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Error matching face: {str(e)}")
