"""Public read-only demand signals. External credentials remain server-side."""
import os
import math
import threading
from datetime import datetime, timedelta, timezone
import requests
from fastapi import APIRouter

router = APIRouter(prefix="/data/demand-radar")
KST = timezone(timedelta(hours=9))
CITIES = {
    "seoul": ("서울", 37.5665, 126.9780),
    "pohang": ("포항", 36.0190, 129.3435),
    "busan": ("부산", 35.1796, 129.0756),
    "daegu": ("대구", 35.8714, 128.6014),
}
GROUPS = {
    "season": ["구룡포 과메기", "햇과메기", "청어 과메기", "꽁치 과메기"],
    "party": ["과메기 야채세트", "과메기 20미", "연말 안주"],
    "solo": ["과메기 혼술", "과메기 도시락", "과메기 소량"],
    "first": ["과메기 먹는 법", "과메기 처음", "과메기 체험팩"],
    "camp": ["캠핑 과메기", "진공포장 과메기", "캠핑 안주"],
    "snack": ["스낵 커피 세트", "커피 소량팩", "과메기 외 간식"],
}
_cache = {}
_locks = {key: threading.Lock() for key in (*CITIES, "trends")}

def cached(key, ttl, producer):
    with _locks[key]:
        now = datetime.now(timezone.utc)
        entry = _cache.get(key)
        if entry and now < entry[0]:
            return entry[1]
        payload = producer()
        _cache[key] = (now + timedelta(seconds=ttl if payload["status"] == "ok" else 300), payload)
        return payload

def weather_forecast(city):
    name, lat, lon = CITIES[city]
    base = {"source": "MET Norway", "city": name, "fetched_at": datetime.now(timezone.utc).isoformat()}
    try:
        response = requests.get("https://api.met.no/weatherapi/locationforecast/2.0/compact",
            params={"lat": lat, "lon": lon},
            headers={"User-Agent": "Guamegi-DemandRadar/2.0 https://github.com/ahky900-art/advertisement"},
            timeout=12)
        response.raise_for_status()
        properties = response.json()["properties"]
        data = {}
        for point in properties["timeseries"]:
            local = datetime.fromisoformat(point["time"].replace("Z", "+00:00")).astimezone(KST)
            # Noon local time; future dates with only six-hour samples may use nearest time, explicitly labelled.
            distance = abs(local.hour * 60 + local.minute - 720)
            temp = float(point["data"]["instant"]["details"]["air_temperature"])
            day = local.date().isoformat()
            if distance <= 180 and math.isfinite(temp) and (day not in data or distance < data[day]["distance"]):
                data[day] = {"temperature": temp, "local_time": local.strftime("%H:%M"), "distance": distance}
        return {**base, "status": "ok" if data else "upstream_error",
            "updated_at": properties.get("meta", {}).get("updated_at"),
            "days": {day: {k: v for k, v in p.items() if k != "distance"} for day,p in data.items()}}
    except (requests.RequestException, ValueError, KeyError, TypeError):
        return {**base, "status": "upstream_error", "days": {}}

@router.get("/weather")
def weather(region: str = "pohang"):
    if region not in CITIES:
        return {"status": "unsupported_region", "days": {}}
    return cached(region, 3600, lambda: weather_forecast(region))

def compute_trend(points, start):
    """Require all 14 daily observations; do not assume missing observations are zero."""
    dates = [(start + timedelta(days=i)).isoformat() for i in range(14)]
    values = {}
    for point in points:
        try:
            v = float(point["ratio"])
            if math.isfinite(v) and 0 <= v <= 100:
                values[point["period"]] = v
        except (KeyError, ValueError, TypeError):
            continue
    if any(d not in values for d in dates):
        return {"status": "insufficient_data", "observations": sum(d in values for d in dates)}
    previous = sum(values[d] for d in dates[:7]) / 7
    recent = sum(values[d] for d in dates[7:]) / 7
    return {"status": "ok" if previous > 0 else "zero_baseline",
        "previous_mean": round(previous, 3), "recent_mean": round(recent, 3),
        "change_pct": round((recent / previous - 1) * 100, 2) if previous > 0 else None,
        "observations": 14}

def trends_fetch():
    today = datetime.now(KST).date()
    end = today - timedelta(days=2)
    start = end - timedelta(days=13)
    base = {"source": "Naver DataLab Search Trend", "fetched_at": datetime.now(timezone.utc).isoformat(),
        "start": start.isoformat(), "end": end.isoformat(), "groups": {}}
    if os.getenv("NAVER_DATALAB_CLIENT_ID","").strip() and os.getenv("NAVER_DATALAB_CLIENT_SECRET","").strip():
        url = "https://openapi.naver.com/v1/datalab/search"
        headers = {"X-Naver-Client-Id": os.environ["NAVER_DATALAB_CLIENT_ID"], "X-Naver-Client-Secret": os.environ["NAVER_DATALAB_CLIENT_SECRET"]}
    elif os.getenv("NAVER_API_HUB_CLIENT_ID","").strip() and os.getenv("NAVER_API_HUB_CLIENT_SECRET","").strip():
        url = "https://naverapihub.apigw.ntruss.com/search-trend/v1/search"
        headers = {"X-NCP-APIGW-API-KEY-ID": os.environ["NAVER_API_HUB_CLIENT_ID"], "X-NCP-APIGW-API-KEY": os.environ["NAVER_API_HUB_CLIENT_SECRET"]}
    else:
        return {**base, "status": "not_configured"}
    keys = list(GROUPS)
    for offset in range(0, len(keys), 5):
        batch = keys[offset:offset+5]
        try:
            response = requests.post(url, headers=headers,
                json={"startDate": start.isoformat(), "endDate": end.isoformat(),
                      "timeUnit": "date", "keywordGroups": [{"groupName": k, "keywords": GROUPS[k]} for k in batch]},
                timeout=12)
            response.raise_for_status()
            for row in response.json()["results"]:
                key = row.get("title")
                if key in batch:
                    base["groups"][key] = {**compute_trend(row.get("data", []), start), "keywords": GROUPS[key]}
        except requests.HTTPError as e:
            code = e.response.status_code if e.response is not None else None
            for key in batch:
                base["groups"][key] = {"status": "upstream_error", "http_status": code}
        except (requests.RequestException, ValueError, KeyError, TypeError):
            for key in batch:
                base["groups"][key] = {"status": "upstream_error"}
    base["status"] = "ok" if any(g.get("status") in ("ok", "zero_baseline", "insufficient_data") for g in base["groups"].values()) else "upstream_error"
    return base

@router.get("/trends")
def trends():
    return cached("trends", 21600, trends_fetch)
