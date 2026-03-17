import io
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from datetime import datetime
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet

def generate_prescription_pdf(patient: dict, medical_record: dict) -> io.BytesIO:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter)
    styles = getSampleStyleSheet()
    elements = []
    
    # Header
    elements.append(Paragraph("<b>HOSPITAL MANAGEMENT SYSTEM</b>", styles['Title']))
    elements.append(Paragraph("<b>Official Medical Prescription</b>", styles['Heading2']))
    elements.append(Spacer(1, 12))
    
    # Patient Info
    info = [
        [f"Patient Name: {patient.get('name', 'N/A')}", f"Date: {medical_record.get('date', datetime.utcnow().strftime('%Y-%m-%d'))}"],
        [f"Age: {patient.get('age', 'N/A')}", f"Doctor ID: {medical_record.get('doctor_id', 'N/A')}"],
        [f"Weight: {patient.get('weight', 'N/A')} kg", f"Height: {patient.get('height', 'N/A')} cm"],
    ]
    t_info = Table(info, colWidths=[250, 250])
    t_info.setStyle(TableStyle([
        ('TEXTCOLOR', (0,0), (-1,-1), colors.black),
        ('ALIGN', (0,0), (-1,-1), 'LEFT'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
    ]))
    elements.append(t_info)
    elements.append(Spacer(1, 20))
    
    # Medical Details
    elements.append(Paragraph(f"<b>Diagnosis:</b> {medical_record.get('diagnosis', 'N/A')}", styles['Normal']))
    elements.append(Spacer(1, 6))
    elements.append(Paragraph(f"<b>Symptoms:</b> {medical_record.get('symptoms', 'N/A')}", styles['Normal']))
    elements.append(Spacer(1, 20))
    
    # Prescribed Medicines Table
    elements.append(Paragraph("<b>Prescribed Medicines:</b>", styles['Heading3']))
    medicines = medical_record.get('prescribed_medicines', [])
    if medicines:
        med_data = [["Medicine ID", "Quantity"]]
        for m in medicines:
            med_data.append([str(m.get('medicine_id', 'Unknown')), str(m.get('quantity', 0))])
            
        t_meds = Table(med_data, colWidths=[300, 100])
        t_meds.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.grey),
            ('TEXTCOLOR', (0,0), (-1,0), colors.whitesmoke),
            ('ALIGN', (0,0), (-1,-1), 'CENTER'),
            ('GRID', (0,0), (-1,-1), 1, colors.black),
            ('BOTTOMPADDING', (0,0), (-1,0), 12),
        ]))
        elements.append(t_meds)
    else:
        elements.append(Paragraph("<i>No medicines prescribed.</i>", styles['Normal']))
        
    elements.append(Spacer(1, 40))
    
    # Footer
    elements.append(Paragraph(f"<b>Doctor's Notes:</b> {medical_record.get('prescription', 'None')}", styles['Normal']))
    elements.append(Spacer(1, 60))
    elements.append(Paragraph("_______________________", styles['Normal']))
    elements.append(Paragraph("Doctor's Signature", styles['Normal']))
    
    doc.build(elements)
    buffer.seek(0)
    return buffer
