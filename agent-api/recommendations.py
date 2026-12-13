"""Seller-reviewed product recommendations. No external listing is executed here."""
import json
from typing import Literal
from fastapi import APIRouter, Header, Query, HTTPException
from pydantic import BaseModel, Field, field_validator
from reporting import seller_auth, db_conn

router = APIRouter(prefix="/agent/recommendations", tags=["product-recommendations"])

class RecommendationDraft(BaseModel):
    product_id: str = Field(min_length=1,max_length=120)
    product_name: str = Field(min_length=2,max_length=300)
    description: str = Field(min_length=5,max_length=5000)
    sale_price: int | None = Field(default=None,ge=1)
    source: Literal["seller_catalog","smartstore_api","seller_input"] = "seller_catalog"
    selection_reason: str = Field(min_length=5,max_length=1000)
    verified_facts: str = Field(default="",max_length=6000)
    generated_copy: dict

    @field_validator("generated_copy")
    @classmethod
    def validate_generated(cls,value):
        if not isinstance(value,dict) or not str(value.get("product_name") or "").strip():
            raise ValueError("AI 상품명과 생성된 결과가 있어야 저장할 수 있습니다.")
        prompts=value.get("image_prompts")
        if not isinstance(prompts,list) or len(prompts)<3:
            raise ValueError("이미지 프롬프트는 3개 이상 필요합니다.")
        if any(not isinstance(item,dict) or not str(item.get("prompt") or "").strip() for item in prompts):
            raise ValueError("각 이미지 프롬프트의 내용은 비어 있을 수 없습니다.")
        if len(json.dumps(value,ensure_ascii=False))>80000:
            raise ValueError("초안은 80KB를 초과할 수 없습니다.")
        return value

def ensure_table(conn):
    conn.execute("""
        CREATE TABLE IF NOT EXISTS agent_product_recommendations (
            id BIGSERIAL PRIMARY KEY,
            product_id TEXT NOT NULL,
            product_name TEXT NOT NULL,
            description TEXT NOT NULL,
            sale_price INTEGER,
            source TEXT NOT NULL,
            selection_reason TEXT NOT NULL,
            verified_facts TEXT NOT NULL,
            generated_copy JSONB NOT NULL,
            state TEXT NOT NULL DEFAULT 'awaiting_seller_review',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)
    conn.execute("""
        CREATE INDEX IF NOT EXISTS idx_product_recommendations_created
        ON agent_product_recommendations (created_at DESC)
    """)

@router.post("/drafts")
def create_recommendation_draft(req:RecommendationDraft,authorization:str=Header(default="")):
    """Persist a content proposal for review; DOES NOT create a Naver product."""
    seller_auth(authorization)
    with db_conn() as conn:
        ensure_table(conn)
        row=conn.execute("""
            INSERT INTO agent_product_recommendations
            (product_id,product_name,description,sale_price,source,
             selection_reason,verified_facts,generated_copy)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s::jsonb)
            RETURNING id,created_at
        """,(req.product_id,req.product_name,req.description,req.sale_price,
             req.source,req.selection_reason,req.verified_facts,
             json.dumps(req.generated_copy,ensure_ascii=False))).fetchone()
    return {"id":row[0],"state":"awaiting_seller_review",
            "created_at":row[1].isoformat(),
            "external_published":False,
            "message":"상품추천 초안을 PostgreSQL에 저장했습니다. 판매자 검토 및 네이버 실제 등록은 별도 단계입니다."}

@router.get("/drafts")
def list_recommendation_drafts(
    limit:int=Query(default=12,ge=1,le=50),
    authorization:str=Header(default="")
):
    seller_auth(authorization)
    with db_conn() as conn:
        ensure_table(conn)
        rows=conn.execute("""
            SELECT id,product_id,product_name,description,sale_price,source,
                   selection_reason,verified_facts,generated_copy,state,created_at
            FROM agent_product_recommendations ORDER BY id DESC LIMIT %s
        """,(limit,)).fetchall()
    return {"items":[{
        "id":r[0],"product_id":r[1],"product_name":r[2],
        "description":r[3],"sale_price":r[4],"source":r[5],
        "selection_reason":r[6],"verified_facts":r[7],"generated_copy":r[8],
        "state":r[9],"created_at":r[10].isoformat()
    } for r in rows],"count":len(rows),"external_published":False}
