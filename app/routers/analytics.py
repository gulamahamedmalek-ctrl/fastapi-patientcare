from fastapi import APIRouter, Depends, Query
from datetime import datetime, timedelta
from app.core.database import (
    patients_collection, queue_collection, pharmacy_orders_collection,
    users_collection, invoices_collection, medical_records_collection,
    inventory_collection, appointments_collection, lab_requests_collection
)
from app.core.security import get_current_user

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


# ── Patient Trends (registrations per month) ─────────────────────
@router.get("/patient-trends")
async def patient_trends(
    months: int = Query(12, ge=1, le=24),
    current_user: dict = Depends(get_current_user)
):
    """Monthly patient registration count for the last N months."""
    cutoff = datetime.utcnow() - timedelta(days=months * 30)
    
    pipeline = [
        {"$match": {"created_at": {"$gte": cutoff}, "is_deleted": {"$ne": True}}},
        {"$group": {
            "_id": {
                "year": {"$year": "$created_at"},
                "month": {"$month": "$created_at"}
            },
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id.year": 1, "_id.month": 1}}
    ]
    
    cursor = patients_collection.aggregate(pipeline)
    results = await cursor.to_list(length=None)
    
    month_names = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
                   "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    
    data = []
    for r in results:
        label = f"{month_names[r['_id']['month']]} {r['_id']['year']}"
        data.append({"month": label, "patients": r["count"]})
    
    return {"data": data}


# ── Queue Stats (avg wait, patients per day, peak hours) ─────────
@router.get("/queue-stats")
async def queue_stats(
    days: int = Query(30, ge=1, le=90),
    current_user: dict = Depends(get_current_user)
):
    """Queue analytics: patients per day, peak hours."""
    cutoff = datetime.utcnow() - timedelta(days=days)
    
    # Patients per day
    daily_pipeline = [
        {"$match": {"created_at": {"$gte": cutoff}}},
        {"$group": {
            "_id": {
                "year": {"$year": "$created_at"},
                "month": {"$month": "$created_at"},
                "day": {"$dayOfMonth": "$created_at"}
            },
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id.year": 1, "_id.month": 1, "_id.day": 1}},
        {"$limit": 30}
    ]
    cursor = queue_collection.aggregate(daily_pipeline)
    daily_results = await cursor.to_list(length=30)
    
    daily_data = []
    for r in daily_results:
        d = r["_id"]
        label = f"{d['day']}/{d['month']}"
        daily_data.append({"date": label, "patients": r["count"]})
    
    # Peak hours
    hourly_pipeline = [
        {"$match": {"created_at": {"$gte": cutoff}}},
        {"$group": {
            "_id": {"$hour": "$created_at"},
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id": 1}}
    ]
    cursor = queue_collection.aggregate(hourly_pipeline)
    hourly_results = await cursor.to_list(length=24)
    
    hourly_data = []
    for r in hourly_results:
        hour = r["_id"]
        label = f"{hour:02d}:00"
        hourly_data.append({"hour": label, "patients": r["count"]})
    
    # Summary stats
    total_served = await queue_collection.count_documents({
        "created_at": {"$gte": cutoff}, "status": "completed"
    })
    total_queue = await queue_collection.count_documents({"created_at": {"$gte": cutoff}})
    avg_per_day = round(total_queue / max(days, 1), 1)
    
    return {
        "daily": daily_data,
        "hourly": hourly_data,
        "summary": {
            "total_served": total_served,
            "total_queue": total_queue,
            "avg_per_day": avg_per_day
        }
    }


# ── Top Prescribed Medicines ─────────────────────────────────────
@router.get("/top-medicines")
async def top_medicines(
    limit: int = Query(10, ge=5, le=20),
    current_user: dict = Depends(get_current_user)
):
    """Top N most prescribed medicines from pharmacy orders."""
    pipeline = [
        {"$match": {"is_deleted": {"$ne": True}}},
        {"$unwind": "$items"},
        {"$group": {
            "_id": "$items.medicine_name",
            "total_quantity": {"$sum": "$items.quantity"},
            "order_count": {"$sum": 1}
        }},
        {"$sort": {"order_count": -1}},
        {"$limit": limit}
    ]
    
    cursor = pharmacy_orders_collection.aggregate(pipeline)
    results = await cursor.to_list(length=limit)
    
    data = []
    for r in results:
        if r["_id"]:
            data.append({
                "medicine": r["_id"],
                "orders": r["order_count"],
                "quantity": r["total_quantity"]
            })
    
    return {"data": data}


# ── Consultations Per Doctor ─────────────────────────────────────
@router.get("/doctor-performance")
async def doctor_performance(
    days: int = Query(30, ge=1, le=90),
    current_user: dict = Depends(get_current_user)
):
    """Consultations completed per doctor in the last N days."""
    cutoff = datetime.utcnow() - timedelta(days=days)
    
    cursor = queue_collection.aggregate(pipeline)
    results = await cursor.to_list(length=10)
    
    # Get doctor names
    data = []
    for r in results:
        doc_id = r["_id"]
        # Try to get doctor name from users collection
        doctor = await users_collection.find_one(
            {"email": doc_id},
            {"name": 1}
        )
        name = doctor["name"] if doctor else doc_id
        data.append({
            "doctor": name,
            "consultations": r["consultations"]
        })
    
    return {"data": data}


# ── Patient Demographics (age distribution) ──────────────────────
@router.get("/demographics")
async def patient_demographics(
    current_user: dict = Depends(get_current_user)
):
    """Patient age and gender distribution."""
    # Age distribution
    cursor = patients_collection.find(
        {"is_deleted": {"$ne": True}, "age": {"$exists": True}},
        {"age": 1, "gender": 1}
    )
    patients = await cursor.to_list(length=1000)
    
    age_groups = {"0-18": 0, "19-30": 0, "31-45": 0, "46-60": 0, "60+": 0}
    gender_count = {}
    
    for p in patients:
        age = p.get("age", 0)
        if isinstance(age, str):
            try:
                age = int(age)
            except ValueError:
                continue
        
        if age <= 18:
            age_groups["0-18"] += 1
        elif age <= 30:
            age_groups["19-30"] += 1
        elif age <= 45:
            age_groups["31-45"] += 1
        elif age <= 60:
            age_groups["46-60"] += 1
        else:
            age_groups["60+"] += 1
        
        gender = p.get("gender")
        if gender in ["Male", "Female"]:
            gender_count[gender] = gender_count.get(gender, 0) + 1
    
    age_data = [{"group": k, "count": v} for k, v in age_groups.items()]
    gender_data = [{"gender": k, "count": v} for k, v in gender_count.items()]
    
    return {"age": age_data, "gender": gender_data}


# ── Revenue Overview ─────────────────────────────────────────────
@router.get("/revenue")
async def revenue_analytics(
    months: int = Query(6, ge=1, le=12),
    current_user: dict = Depends(get_current_user)
):
    """Monthly revenue from invoices."""
    cutoff = datetime.utcnow() - timedelta(days=months * 30)
    
    pipeline = [
        {"$match": {"created_at": {"$gte": cutoff}, "is_deleted": {"$ne": True}}},
        {"$group": {
            "_id": {
                "year": {"$year": "$created_at"},
                "month": {"$month": "$created_at"}
            },
            "revenue": {"$sum": "$total_amount"},
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id.year": 1, "_id.month": 1}}
    ]
    
    cursor = invoices_collection.aggregate(pipeline)
    results = await cursor.to_list(length=None)
    
    month_names = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
                   "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    
    data = []
    for r in results:
        label = f"{month_names[r['_id']['month']]} {r['_id']['year']}"
        data.append({
            "month": label,
            "revenue": round(r["revenue"], 2),
            "invoices": r["count"]
        })
    
    # Total revenue
    total = sum(d["revenue"] for d in data)
    
    return {"data": data, "total_revenue": round(total, 2)}


# ── Inventory Health ─────────────────────────────────────────────
@router.get("/inventory-health")
async def inventory_health(
    current_user: dict = Depends(get_current_user)
):
    """Inventory stock levels and expiry warnings."""
    cursor = inventory_collection.find(
        {"is_deleted": {"$ne": True}},
        {"item_name": 1, "quantity": 1, "expiry_date": 1, "category": 1}
    )
    items = await cursor.to_list(length=1000)
    
    low_stock = []  # qty < 20
    expiring_soon = []  # within 30 days
    by_category = {}
    
    now = datetime.utcnow()
    thirty_days = now + timedelta(days=30)
    
    for item in items:
        qty = item.get("quantity", 0)
        name = item.get("item_name", "Unknown")
        cat = item.get("category", "Other")
        
        by_category[cat] = by_category.get(cat, 0) + 1
        
        if qty < 20:
            low_stock.append({"name": name, "quantity": qty})
        
        exp = item.get("expiry_date")
        if exp:
            if isinstance(exp, str):
                try:
                    exp = datetime.fromisoformat(exp)
                except ValueError:
                    continue
            if isinstance(exp, datetime) and exp <= thirty_days:
                expiring_soon.append({
                    "name": name,
                    "expiry": exp.strftime("%Y-%m-%d"),
                    "days_left": max(0, (exp - now).days)
                })
    
    category_data = [{"category": k, "count": v} for k, v in by_category.items()]
    
    return {
        "low_stock": sorted(low_stock, key=lambda x: x["quantity"]),
        "expiring_soon": sorted(expiring_soon, key=lambda x: x.get("days_left", 99)),
        "by_category": category_data,
        "total_items": len(items)
    }


# ── Appointment Analytics ─────────────────────────────────────────
@router.get("/appointment-stats")
async def appointment_stats(
    days: int = Query(30, ge=1, le=90),
    current_user: dict = Depends(get_current_user)
):
    """Appointment completion, no-show rate, and busiest days."""
    cutoff = datetime.utcnow() - timedelta(days=days)
    
    # Status breakdown
    status_pipeline = [
        {"$match": {"created_at": {"$gte": cutoff}, "is_deleted": {"$ne": True}}},
        {"$group": {"_id": "$status", "count": {"$sum": 1}}},
    ]
    cursor = appointments_collection.aggregate(status_pipeline)
    status_results = await cursor.to_list(length=10)
    status_map = {r["_id"]: r["count"] for r in status_results if r["_id"]}
    
    total = sum(status_map.values())
    completed = status_map.get("completed", 0)
    cancelled = status_map.get("cancelled", 0)
    no_show = status_map.get("no_show", 0) + status_map.get("missed", 0)
    
    no_show_rate = round((no_show / max(total, 1)) * 100, 1)
    completion_rate = round((completed / max(total, 1)) * 100, 1)
    
    # Busiest days of the week
    day_pipeline = [
        {"$match": {"created_at": {"$gte": cutoff}, "is_deleted": {"$ne": True}}},
        {"$group": {
            "_id": {"$dayOfWeek": "$created_at"},
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id": 1}}
    ]
    cursor = appointments_collection.aggregate(day_pipeline)
    day_results = await cursor.to_list(length=7)
    
    day_names = ["", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    busiest_days = []
    for r in day_results:
        dow = r["_id"]
        if 1 <= dow <= 7:
            busiest_days.append({"day": day_names[dow], "appointments": r["count"]})
    
    return {
        "summary": {
            "total": total,
            "completed": completed,
            "cancelled": cancelled,
            "no_show": no_show,
            "no_show_rate": no_show_rate,
            "completion_rate": completion_rate,
        },
        "status_breakdown": [
            {"status": k, "count": v} for k, v in status_map.items()
        ],
        "busiest_days": busiest_days
    }


# ── Lab Analytics ─────────────────────────────────────────────────
@router.get("/lab-analytics")
async def lab_analytics(
    days: int = Query(30, ge=1, le=90),
    current_user: dict = Depends(get_current_user)
):
    """Top lab tests and pending vs completed counts."""
    cutoff = datetime.utcnow() - timedelta(days=days)
    
    # Top tests
    test_pipeline = [
        {"$match": {"created_at": {"$gte": cutoff}, "is_deleted": {"$ne": True}}},
        {"$group": {"_id": "$test_name", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 10}
    ]
    cursor = lab_requests_collection.aggregate(test_pipeline)
    test_results = await cursor.to_list(length=10)
    top_tests = [{"test": r["_id"], "count": r["count"]} for r in test_results if r["_id"]]
    
    # Status counts
    status_pipeline = [
        {"$match": {"created_at": {"$gte": cutoff}, "is_deleted": {"$ne": True}}},
        {"$group": {"_id": "$status", "count": {"$sum": 1}}}
    ]
    cursor = lab_requests_collection.aggregate(status_pipeline)
    status_results = await cursor.to_list(length=10)
    status_map = {r["_id"]: r["count"] for r in status_results if r["_id"]}
    
    total = sum(status_map.values())
    pending = status_map.get("pending", 0) + status_map.get("in_progress", 0)
    completed = status_map.get("completed", 0)
    
    return {
        "top_tests": top_tests,
        "summary": {
            "total": total,
            "pending": pending,
            "completed": completed,
            "completion_rate": round((completed / max(total, 1)) * 100, 1)
        },
        "status_breakdown": [{"status": k, "count": v} for k, v in status_map.items()]
    }


# ── Patient Revisit Tracking ─────────────────────────────────────
@router.get("/patient-revisits")
async def patient_revisits(
    months: int = Query(6, ge=1, le=12),
    current_user: dict = Depends(get_current_user)
):
    """New vs returning patient visits per month."""
    cutoff = datetime.utcnow() - timedelta(days=months * 30)
    
    # Get all queue entries grouped by patient + month
    pipeline = [
        {"$match": {"created_at": {"$gte": cutoff}}},
        {"$group": {
            "_id": {
                "patient_id": "$patient_id",
                "year": {"$year": "$created_at"},
                "month": {"$month": "$created_at"},
            },
            "visit_count": {"$sum": 1}
        }},
    ]
    
    cursor = queue_collection.aggregate(pipeline)
    results = await cursor.to_list(length=None)
    
    # Track first visit month per patient
    patient_first_visit = {}
    monthly_data = {}
    
    for r in results:
        pid = r["_id"]["patient_id"]
        ym = (r["_id"]["year"], r["_id"]["month"])
        
        if pid not in patient_first_visit or ym < patient_first_visit[pid]:
            patient_first_visit[pid] = ym
    
    month_names = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
                   "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    
    for r in results:
        pid = r["_id"]["patient_id"]
        ym = (r["_id"]["year"], r["_id"]["month"])
        label = f"{month_names[ym[1]]} {ym[0]}"
        
        if label not in monthly_data:
            monthly_data[label] = {"month": label, "new": 0, "returning": 0, "_sort": ym}
        
        if patient_first_visit.get(pid) == ym:
            monthly_data[label]["new"] += 1
        else:
            monthly_data[label]["returning"] += 1
    
    data = sorted(monthly_data.values(), key=lambda x: x.get("_sort", (0, 0)))
    for d in data:
        d.pop("_sort", None)
    
    return {"data": data}


# ── Today's Live Stats ────────────────────────────────────────────
@router.get("/today")
async def todays_stats(
    current_user: dict = Depends(get_current_user)
):
    """Real-time stats for today only."""
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    
    patients_today = await patients_collection.count_documents({
        "created_at": {"$gte": today_start}, "is_deleted": {"$ne": True}
    })
    
    queue_today = await queue_collection.count_documents({"created_at": {"$gte": today_start}})
    completed_today = await queue_collection.count_documents({
        "created_at": {"$gte": today_start}, "status": "completed"
    })
    in_progress = await queue_collection.count_documents({
        "created_at": {"$gte": today_start}, "status": "in_progress"
    })
    waiting = await queue_collection.count_documents({
        "created_at": {"$gte": today_start}, "status": "waiting"
    })
    
    orders_today = await pharmacy_orders_collection.count_documents({
        "created_at": {"$gte": today_start}, "is_deleted": {"$ne": True}
    })
    
    # Today's revenue
    rev_pipeline = [
        {"$match": {"created_at": {"$gte": today_start}, "is_deleted": {"$ne": True}}},
        {"$group": {"_id": None, "total": {"$sum": "$total_amount"}}}
    ]
    rev_cursor = invoices_collection.aggregate(rev_pipeline)
    rev_result = await rev_cursor.to_list(length=1)
    revenue_today = round(rev_result[0]["total"], 2) if rev_result else 0
    
    lab_today = await lab_requests_collection.count_documents({
        "created_at": {"$gte": today_start}, "is_deleted": {"$ne": True}
    })
    
    return {
        "patients_registered": patients_today,
        "queue_total": queue_today,
        "consultations_completed": completed_today,
        "currently_in_progress": in_progress,
        "currently_waiting": waiting,
        "pharmacy_orders": orders_today,
        "revenue": revenue_today,
        "lab_requests": lab_today,
    }


# ── Month-over-Month Comparison ───────────────────────────────────
@router.get("/month-comparison")
async def month_comparison(
    current_user: dict = Depends(get_current_user)
):
    """This month vs last month — key metrics with growth %."""
    now = datetime.utcnow()
    this_month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    last_month_start = (this_month_start - timedelta(days=1)).replace(day=1)
    
    async def count_range(collection, start, end, extra_filter=None):
        q = {"created_at": {"$gte": start, "$lt": end}}
        if extra_filter:
            q.update(extra_filter)
        return await collection.count_documents(q)
    
    async def revenue_range(start, end):
        pipeline = [
            {"$match": {"created_at": {"$gte": start, "$lt": end}, "is_deleted": {"$ne": True}}},
            {"$group": {"_id": None, "total": {"$sum": "$total_amount"}}}
        ]
        cursor = invoices_collection.aggregate(pipeline)
        r = await cursor.to_list(length=1)
        return round(r[0]["total"], 2) if r else 0
    
    def growth(current, previous):
        if previous == 0:
            return 100 if current > 0 else 0
        return round(((current - previous) / previous) * 100, 1)
    
    metrics = {}
    
    # Patients
    p_this = await count_range(patients_collection, this_month_start, now, {"is_deleted": {"$ne": True}})
    p_last = await count_range(patients_collection, last_month_start, this_month_start, {"is_deleted": {"$ne": True}})
    metrics["patients"] = {"this_month": p_this, "last_month": p_last, "growth": growth(p_this, p_last)}
    
    # Queue
    q_this = await count_range(queue_collection, this_month_start, now)
    q_last = await count_range(queue_collection, last_month_start, this_month_start)
    metrics["queue"] = {"this_month": q_this, "last_month": q_last, "growth": growth(q_this, q_last)}
    
    # Revenue
    r_this = await revenue_range(this_month_start, now)
    r_last = await revenue_range(last_month_start, this_month_start)
    metrics["revenue"] = {"this_month": r_this, "last_month": r_last, "growth": growth(r_this, r_last)}
    
    # Pharmacy orders
    o_this = await count_range(pharmacy_orders_collection, this_month_start, now, {"is_deleted": {"$ne": True}})
    o_last = await count_range(pharmacy_orders_collection, last_month_start, this_month_start, {"is_deleted": {"$ne": True}})
    metrics["pharmacy_orders"] = {"this_month": o_this, "last_month": o_last, "growth": growth(o_this, o_last)}
    
    # Lab requests
    l_this = await count_range(lab_requests_collection, this_month_start, now, {"is_deleted": {"$ne": True}})
    l_last = await count_range(lab_requests_collection, last_month_start, this_month_start, {"is_deleted": {"$ne": True}})
    metrics["lab_requests"] = {"this_month": l_this, "last_month": l_last, "growth": growth(l_this, l_last)}
    
    return {"metrics": metrics}

