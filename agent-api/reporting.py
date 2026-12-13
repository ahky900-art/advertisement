"""Final-report evidence, 30-day ad diagnostics and approved operational records.

All seller-supplied records are explicitly unverified. No order, price, advertisement,
or social-channel write is performed by these report endpoints.
"""
import os
import re
import json
import hmac
from datetime import datetime, timezone
from decimal import Decimal
from typing import Literal
from urllib.parse import urlparse

import psycopg
import requests
from fastapi import APIRouter, Header, HTTPException, Query
from pydantic import BaseModel, Field, field_validator

router = APIRouter(prefix="/agent/report", tags=["final-report"])
BASE_ADS = os.getenv("NAVER_ADS_API_BASE", "https://advertisement-naver-api-ymb4.onrender.com").rstrip("/")
KINDS = {"kpi", "weekly", "iteration", "sourcing", "token_cost",
         "sprint", "guardrail", "operations", "agent_run", "product", "other"}
SENSITIVE_FIELDS = {"password", "api_key", "secret", "access_token", "refresh_token",
                    "authorization", "client_secret", "cookie", "bearer"}


def seller_auth(authorization: str):
    expected = os.getenv("AGENT_ACTION_TOKEN", "").strip()
    supplied = authorization.removeprefix("Bearer ").strip()
    if not expected:
        raise HTTPException(status_code=503, detail="AGENT_ACTION_TOKEN 환경변수를 등록해야 보고서 저장을 사용할 수 있습니다.")
    if not supplied or not hmac.compare_digest(expected, supplied):
        raise HTTPException(status_code=401, detail="판매자 실행 토큰 인증이 필요합니다.")


def db_conn():
    dsn = os.getenv("DATABASE_URL", "").strip()
    if not dsn:
        raise HTTPException(status_code=503, detail="DATABASE_URL 미설정: 영구 저장을 사용할 수 없습니다.")
    try:
        return psycopg.connect(dsn, connect_timeout=8)
    except Exception:
        raise HTTPException(status_code=503, detail="보고서 PostgreSQL 연결에 실패했습니다.")


def schema(conn):
    conn.execute("""
      CREATE TABLE IF NOT EXISTS final_report_events (
        id BIGSERIAL PRIMARY KEY,
        kind TEXT NOT NULL,
        item_key TEXT NOT NULL,
        payload JSONB NOT NULL,
        source TEXT NOT NULL DEFAULT 'seller_provided',
        evidence_url TEXT,
        verified BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    """)
    conn.execute("""
      CREATE INDEX IF NOT EXISTS idx_final_report_kind_key
      ON final_report_events (kind, item_key, created_at DESC, id DESC)
    """)
    conn.execute("""
      CREATE TABLE IF NOT EXISTS final_report_guardrail_runs (
        id BIGSERIAL PRIMARY KEY,
        rule_json JSONB NOT NULL,
        result_json JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    """)


def reject_sensitive(value, parents=()):
    if isinstance(value, dict):
        for k, v in value.items():
            key = str(k).strip().lower()
            if any(part in key for part in SENSITIVE_FIELDS):
                raise ValueError("API 비밀키·인증 토큰은 보고서에 저장할 수 없습니다.")
            reject_sensitive(v, parents + (key,))
    elif isinstance(value, list):
        for val in value:
            reject_sensitive(val, parents)


class EvidenceEvent(BaseModel):
    kind: Literal["kpi", "weekly", "iteration", "sourcing", "token_cost", "sprint",
                  "guardrail", "operations", "agent_run", "product", "other"]
    item_key: str = Field(min_length=1, max_length=64, pattern=r"^[a-zA-Z0-9._-]+$")
    payload: dict = Field(default_factory=dict)
    source: Literal["seller_provided", "naver_ads_export", "smartstore_export",
                    "coupang_export", "supplier_document", "manual_platform_check", "other"] = "seller_provided"
    evidence_url: str | None = Field(default=None, max_length=1000)

    @field_validator("payload")
    @classmethod
    def safe_payload(cls, val):
        if len(json.dumps(val, ensure_ascii=False, default=str)) > 24000:
            raise ValueError("증빙 한 건은 24KB를 넘을 수 없습니다.")
        reject_sensitive(val)
        return val

    @field_validator("evidence_url")
    @classmethod
    def safe_evidence(cls, value):
        if not value:
            return None
        parsed = urlparse(value)
        if parsed.scheme not in ("https", "http") or not parsed.netloc:
            raise ValueError("근거 링크는 실제 HTTP(S) 주소여야 합니다.")
        return value


class GuardrailPolicy(BaseModel):
    min_clicks_zero_conversion: int = Field(default=30, ge=1, le=1000000)
    max_daily_spend_krw: int | None = Field(default=None, ge=0)
    min_conversion_rate_pct: float | None = Field(default=None, ge=0, le=100)
    period_days: int = Field(default=30, ge=1, le=30)


@router.get("/health")
def report_health():
    """Anonymous operational capabilities only; no private business data."""
    return {
        "configured": bool(os.getenv("DATABASE_URL")),
        "seller_auth_configured": bool(os.getenv("AGENT_ACTION_TOKEN")),
        "persists_records": bool(os.getenv("DATABASE_URL")),
        "ad_write_enabled": False,
        "source": "PostgreSQL event log; user entries unverified",
    }


@router.post("/events")
def create_event(event: EvidenceEvent, authorization: str = Header(default="")):
    seller_auth(authorization)
    with db_conn() as conn:
        schema(conn)
        row = conn.execute("""
          INSERT INTO final_report_events (kind,item_key,payload,source,evidence_url,verified)
          VALUES (%s,%s,%s::jsonb,%s,%s,FALSE)
          RETURNING id,created_at
        """, (event.kind, event.item_key,
              json.dumps(event.payload, ensure_ascii=False), event.source,
              event.evidence_url)).fetchone()
    return {
        "id": row[0], "kind": event.kind, "item_key": event.item_key,
        "source": event.source, "verified": False, "created_at": row[1].isoformat(),
        "message": "증빙을 서버에 보존했습니다. 출처의 진위는 별도로 확인해야 합니다."
    }


@router.get("/events")
def list_events(kind: str = Query(default="", max_length=30),
                latest: bool = Query(default=True),
                limit: int = Query(default=200, ge=1, le=500),
                authorization: str = Header(default="")):
    seller_auth(authorization)
    if kind and kind not in KINDS:
        raise HTTPException(status_code=400, detail="올바른 증빙 종류가 아닙니다.")
    with db_conn() as conn:
        schema(conn)
        if kind:
            rows = conn.execute("""
              SELECT id,kind,item_key,payload,source,evidence_url,verified,created_at
              FROM final_report_events WHERE kind=%s ORDER BY id DESC LIMIT %s
            """, (kind, limit)).fetchall()
        else:
            rows = conn.execute("""
              SELECT id,kind,item_key,payload,source,evidence_url,verified,created_at
              FROM final_report_events ORDER BY id DESC LIMIT %s
            """, (limit,)).fetchall()
    out = []
    seen = set()
    for r in rows:
        identity = (r[1], r[2])
        if latest and identity in seen:
            continue
        seen.add(identity)
        out.append({
            "id": r[0], "kind": r[1], "item_key": r[2],
            "payload": r[3] if isinstance(r[3], dict) else json.loads(r[3]),
            "source": r[4], "evidence_url": r[5], "verified": r[6],
            "created_at": r[7].isoformat()
        })
    return {"items": out, "count": len(out), "latest_only": latest, "database": "PostgreSQL"}


def safe_float(value):
    if value is None or value == "":
        return None
    try:
        v = float(value)
        return v if v >= 0 and v < 1e15 else None
    except (ValueError, TypeError, OverflowError):
        return None


def compute_kpis(payload):
    """Only produce quantitative metrics when their inputs are present."""
    orders = safe_float(payload.get("orders"))
    revenue = safe_float(payload.get("revenue"))
    margin_pct = safe_float(payload.get("margin_pct"))
    cogs = safe_float(payload.get("cogs"))
    shipping = safe_float(payload.get("shipping"))
    platform_fees = safe_float(payload.get("platform_fees"))
    ads_spend = safe_float(payload.get("ad_spend"))
    profit = None
    profit_kind = "unavailable"
    if all(x is not None for x in (revenue, cogs, shipping, platform_fees, ads_spend)):
        profit = revenue - cogs - shipping - platform_fees - ads_spend
        profit_kind = "verified_formula_unverified_inputs"
    elif all(x is not None for x in (revenue, margin_pct)):
        profit = revenue * margin_pct / 100
        profit_kind = "margin_rate_estimate"
    impressions = safe_float(payload.get("impressions"))
    clicks = safe_float(payload.get("clicks"))
    conversions = safe_float(payload.get("conversions"))
    attributed_revenue = safe_float(payload.get("attributed_revenue"))
    return {
        "orders": orders, "target_orders": 100,
        "remaining_orders": max(0, 100 - orders) if orders is not None else None,
        "sprint_daily_required": round(max(0, 100 - orders) / 7, 2) if orders is not None else None,
        "revenue": revenue, "net_profit": profit, "profit_calculation": profit_kind,
        "net_margin_pct": (profit / revenue * 100 if profit is not None and revenue else None),
        "aov": revenue / orders if orders and revenue is not None else None,
        "impressions": impressions, "clicks": clicks, "conversions": conversions,
        "ctr_pct": clicks / impressions * 100 if clicks is not None and impressions else None,
        "cvr_pct": conversions / clicks * 100 if conversions is not None and clicks else None,
        "roas": attributed_revenue / ads_spend if attributed_revenue is not None and ads_spend else None,
        "roas_source_required": attributed_revenue is None,
    }


@router.get("/summary")
def summary(authorization: str = Header(default="")):
    seller_auth(authorization)
    with db_conn() as conn:
        schema(conn)
        rows = conn.execute("""
          SELECT DISTINCT ON (kind,item_key)
            id,kind,item_key,payload,source,evidence_url,verified,created_at
          FROM final_report_events ORDER BY kind,item_key,id DESC
        """).fetchall()
        workflow = {"pending":0,"succeeded":0,"failed":0,"rejected":0}
        # The existing posting workflow creates this table when first used.
        tab = conn.execute("SELECT to_regclass('public.agent_publish_drafts')").fetchone()
        if tab and tab[0]:
            for status, count in conn.execute("""
              SELECT status,COUNT(*) FROM agent_publish_drafts
              WHERE kind IN ('instagram','naver_product')
              GROUP BY status
            """).fetchall():
                workflow[str(status)] = int(count)
    recent = {}
    for row in rows:
        item = {"kind":row[1],"item_key":row[2],
                "payload":row[3] if isinstance(row[3],dict) else json.loads(row[3]),
                "source":row[4],"evidence_url":row[5],
                "verified":row[6],"created_at":row[7].isoformat()}
        recent.setdefault(row[1], []).append(item)
    current = next((r for r in recent.get("kpi",[]) if r["item_key"]=="final"), None)
    baseline = next((r for r in recent.get("kpi",[]) if r["item_key"]=="baseline"), None)
    return {
        "kpi":compute_kpis(current["payload"]) if current else None,
        "baseline":compute_kpis(baseline["payload"]) if baseline else None,
        "snapshot_source":current["source"] if current else None,
        "snapshot_verified":False,
        "record_counts":{k:len(v) for k,v in recent.items()},
        "records":recent,
        "publishing":workflow,
        "updated_at":datetime.now(timezone.utc).isoformat(),
        "warning":"Seller-supplied records are not automatically verified against order or payment ledgers."
    }


@router.get("/ads-30d")
def ads_30d(authorization: str = Header(default="")):
    seller_auth(authorization)
    try:
        response=requests.get(BASE_ADS+"/api/naver/adgroup-stats",
                              params={"days":30},timeout=55)
        response.raise_for_status()
        data=response.json()
    except requests.RequestException as exc:
        raise HTTPException(status_code=502,detail="네이버 검색광고 30일 조회 실패: "+type(exc).__name__)
    groups=data.get("items") or []
    daily=data.get("daily") or []
    def total(field,collection,alternate=None):
        vals = [safe_float(r.get(field)) for r in collection if isinstance(r,dict)]
        present = [v for v in vals if v is not None]
        return sum(present) if present else None
    result={
        "period":{"since":data.get("since"),"until":data.get("until"),"days":30},
        "impressions":total("impCnt",daily),
        "clicks":total("clkCnt",daily),
        "conversions":total("convCnt",daily),
        "adgroups":[{"id":str(r.get("id") or ""),"name":str(r.get("name") or ""),
                     "clicks":safe_float(r.get("clkCnt")),
                     "impressions":safe_float(r.get("impCnt")),
                     "conversions":safe_float(r.get("convCnt")),
                     "status":r.get("status")}
                    for r in groups if isinstance(r,dict)],
        "daily":daily,
        "source":"naver_searchad_api",
        "observed_at":datetime.now(timezone.utc).isoformat(),
        "data_status":data.get("dataStatus"),
        "not_orders":True,
        "note":"광고 API 전환은 순주문 원장과 다르며, 광고비·광고 귀속 매출은 이 응답에 없습니다."
    }
    return result


@router.post("/guardrails/evaluate")
def evaluate_guardrails(policy: GuardrailPolicy, authorization: str = Header(default="")):
    """Automated data-driven *recommendations*, not unilateral account changes."""
    seller_auth(authorization)
    current=ads_30d(authorization)
    selected=[]
    no_data=0
    for group in current["adgroups"]:
        clicks,conversions=group["clicks"],group["conversions"]
        if clicks is None or conversions is None:
            no_data+=1
            continue
        alert=(clicks>=policy.min_clicks_zero_conversion and conversions==0)
        if policy.min_conversion_rate_pct is not None and clicks>0:
            alert=alert or (clicks>=policy.min_clicks_zero_conversion and
                            conversions/clicks*100<policy.min_conversion_rate_pct)
        if alert:
            selected.append({
                "group_id":group["id"],"group_name":group["name"],
                "clicks":clicks,"conversions":conversions,
                "recommendation":"검토 후 중단 후보",
                "execution_performed":False,
                "note":"광고그룹 단위 판단입니다. 키워드별 전환·예산은 별도 분석 필요."
            })
    result={
        "policy":policy.model_dump(),
        "period":current["period"],
        "recommendations":selected,
        "affected_groups":len(selected),
        "insufficient_metric_groups":no_data,
        "execution_performed":False,
        "requires_human_approval":True,
        "explanation":"권고 분석만 자동화했습니다. 광고 중단 API는 호출하지 않습니다."
    }
    with db_conn() as conn:
        schema(conn)
        rec=conn.execute("""
          INSERT INTO final_report_guardrail_runs(rule_json,result_json)
          VALUES (%s::jsonb,%s::jsonb) RETURNING id,created_at
        """,(json.dumps(policy.model_dump()),json.dumps(result,ensure_ascii=False))).fetchone()
    result["run_id"]=rec[0]
    result["created_at"]=rec[1].isoformat()
    return result


@router.get("/guardrails/history")
def guardrail_history(limit:int=Query(default=15,ge=1,le=100),
                      authorization:str=Header(default="")):
    seller_auth(authorization)
    with db_conn() as conn:
        schema(conn)
        rows=conn.execute("""
          SELECT id,rule_json,result_json,created_at FROM final_report_guardrail_runs
          ORDER BY id DESC LIMIT %s
        """,(limit,)).fetchall()
    return {"items":[{"id":r[0],"policy":r[1],"result":r[2],
                      "created_at":r[3].isoformat()} for r in rows]}


@router.get("/economics")
def economics(
    price:float=Query(gt=0), cogs:float=Query(ge=0),
    shipping:float=Query(ge=0), fees:float=Query(ge=0),
    packaging:float=Query(ge=0,default=0),
    other:float=Query(ge=0,default=0),
    expected_cvr_pct:float=Query(ge=0,le=100,default=0),
    authorization:str=Header(default="")
):
    seller_auth(authorization)
    margin=price-cogs-shipping-fees-packaging-other
    if margin<=0:
        return {"margin_before_ads":margin,"negative_margin":True,"break_even_roas":None,
                "max_cpc":0,"recommendation":"광고 집행 전 원가 또는 판매가 재검토"}
    return {"margin_before_ads":margin,"negative_margin":False,
            "break_even_roas":round(price/margin,4),
            "break_even_roas_pct":round(price/margin*100,2),
            "max_cpc":round(margin*expected_cvr_pct/100,2),
            "recommendation":"예상 CVR과 광고 귀속 수익으로 입찰 상한 재검토",
            "source":"user_supplied_costs_unverified"}


@router.get("/export.docx")
def export_report_docx(authorization: str = Header(default="")):
    """Download a source-labeled editable Word draft using persisted evidence.

    The result is a draft, not proof of full rubric completion. To avoid
    treating a failed external Ads API as zero, missing Ads stays unavailable.
    """
    seller_auth(authorization)
    from report_export import build_final_report
    from fastapi.responses import StreamingResponse
    snapshot = summary(authorization)
    ads = None
    try:
        ads = ads_30d(authorization)
    except HTTPException:
        pass
    stream = build_final_report(snapshot, ads=ads)
    return StreamingResponse(
        stream,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={
            "Content-Disposition": 'attachment; filename="IMEN491W_Evidence_Based_Report.docx"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff"
        }
    )
