from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
import io
import pandas as pd
from app.core.database import patients_collection, inventory_collection
from app.core.security import get_current_user

router = APIRouter()

@router.get("/api/export/{entity}")
async def export_data(
    entity: str, 
    format: str = Query("excel", pattern="^(excel|pdf)$"),
    current_user: dict = Depends(get_current_user)
):
    """
    Export Patients or Inventory data to Excel or PDF.
    """
    if entity not in ["patients", "inventory"]:
        raise HTTPException(status_code=400, detail="Invalid entity for export. Use 'patients' or 'inventory'.")

    # Fetch Data
    query = {"is_deleted": {"$ne": True}}
    
    if entity == "patients":
        cursor = patients_collection.find(query).sort("name", 1)
        docs = await cursor.to_list(length=1000)
        data = []
        for doc in docs:
            data.append({
                "Name": doc.get("name"),
                "Age": doc.get("age"),
                "Weight (kg)": doc.get("weight"),
                "Height (cm)": doc.get("height"),
                "Phone": doc.get("phone", "N/A"),
                "Registered": doc.get("created_at").strftime("%Y-%m-%d") if doc.get("created_at") else "N/A"
            })
    elif entity == "inventory":
        cursor = inventory_collection.find(query).sort("item_name", 1)
        docs = await cursor.to_list(length=1000)
        data = []
        for doc in docs:
            data.append({
                "Item Name": doc.get("item_name"),
                "Category": doc.get("category"),
                "Quantity": doc.get("quantity"),
                "Unit Price": doc.get("unit_price"),
                "Supplier": doc.get("supplier", "N/A"),
                "Batch Number": doc.get("batch_number", "N/A"),
                "Expiry Date": doc.get("expiry_date").strftime("%Y-%m-%d") if doc.get("expiry_date") else "N/A"
            })
            
    if not data:
        raise HTTPException(status_code=404, detail="No data available to export.")

    df = pd.DataFrame(data)

    if format == "excel":
        output = io.BytesIO()
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            df.to_excel(writer, index=False, sheet_name=entity.capitalize())
        output.seek(0)
        
        headers = {
            'Content-Disposition': f'attachment; filename="{entity}_export.xlsx"'
        }
        return StreamingResponse(
            output, 
            headers=headers, 
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
        
    elif format == "pdf":
        from reportlab.lib.pagesizes import letter, landscape
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
        from reportlab.lib import colors
        from reportlab.lib.styles import getSampleStyleSheet
        
        output = io.BytesIO()
        doc = SimpleDocTemplate(output, pagesize=landscape(letter))
        elements = []
        
        styles = getSampleStyleSheet()
        title = Paragraph(f"{entity.capitalize()} Export Report", styles['Title'])
        elements.append(title)
        elements.append(Spacer(1, 12))
        
        table_data = [df.columns.tolist()] + df.values.tolist()
        
        table = Table(table_data)
        
        style = TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 10),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
            ('TEXTCOLOR', (0, 1), (-1, -1), colors.black),
            ('ALIGN', (0, 1), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 1), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 1, colors.black)
        ])
        table.setStyle(style)
        
        elements.append(table)
        doc.build(elements)
        
        output.seek(0)
        
        headers = {
            'Content-Disposition': f'attachment; filename="{entity}_export.pdf"'
        }
        return StreamingResponse(
            output, 
            headers=headers, 
            media_type="application/pdf"
        )
