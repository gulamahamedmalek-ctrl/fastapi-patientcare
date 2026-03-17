import qrcode
import io

def generate_emergency_qr(patient: dict) -> io.BytesIO:
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_L,
        box_size=10,
        border=4,
    )
    
    data = (
        f"EMERGENCY MEDICAL INFO\n"
        f"Name: {patient.get('name')}\n"
        f"Age: {patient.get('age')}\n"
        f"Blood Type: {patient.get('blood_type', 'Unknown')}\n"
        f"Allergies: {patient.get('allergies', 'None recorded')}\n"
        f"Patient ID: {str(patient.get('_id', ''))}"
    )
    
    qr.add_data(data)
    qr.make(fit=True)
    
    img = qr.make_image(fill_color="black", back_color="white")
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    buffer.seek(0)
    return buffer
