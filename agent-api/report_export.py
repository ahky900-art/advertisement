"""Generate an editable IMEN491W .docx from recorded evidence only.

Missing evidence remains marked 미확인; user-supplied metrics are unverified.
"""
from io import BytesIO
from datetime import datetime, timezone
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_SECTION_START

def val(row, field, default="미확인"):
    if not isinstance(row, dict):
        return default
    v = row.get(field)
    if v is None or v == "":
        return default
    return str(v)

def money(row, field):
    v=row.get(field) if isinstance(row,dict) else None
    if v is None:return "미확인"
    try: return f"{float(v):,.0f}원"
    except (ValueError, TypeError):return "미확인"

def field_items(doc, record, keys):
    payload=record.get("payload",{}) if record else {}
    tbl=doc.add_table(rows=1,cols=2)
    tbl.style="Light Shading Accent 1"
    tbl.rows[0].cells[0].text="Evidence field"
    tbl.rows[0].cells[1].text="Recorded value"
    for key,label in keys:
        a,b=tbl.add_row().cells
        a.text=label;b.text=val(payload,key)
    doc.add_paragraph("출처: "+(record.get("source","미확인") if record else "미확인")+
                      " · 원본 거래·광고 계정 검증: "+("필요" if record else "미제출"))

def heading(doc,no,title,weight):
    doc.add_heading(f"{no}. {title}",level=1)
    doc.add_paragraph("평가 배점: "+weight)

def pick(records,kind,item_key=None):
    items=records.get(kind,[]) if isinstance(records,dict) else []
    if item_key is not None:
        return next((v for v in items if v.get("item_key")==item_key),None)
    return items[0] if items else None

def build_final_report(summary_data,ads=None,guardrails=None):
    doc=Document()
    sec=doc.sections[0]
    sec.top_margin=Inches(0.75);sec.bottom_margin=Inches(0.7)
    sec.left_margin=Inches(0.8);sec.right_margin=Inches(0.8)
    styles=doc.styles
    styles["Normal"].font.name="Malgun Gothic";styles["Normal"].font.size=Pt(9)
    styles["Title"].font.name="Malgun Gothic"
    for st in ["Heading 1","Heading 2"]:
        styles[st].font.name="Malgun Gothic"
        styles[st].font.color.rgb=RGBColor(23,54,98)
    doc.add_heading("IMEN491W | ADVERTISING ENGINEERING",0)
    p=doc.add_paragraph("AI E-Commerce Agent · Final Project Report")
    p.style="Subtitle"
    doc.add_paragraph("Generated: "+datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"))
    doc.add_paragraph("GitHub: https://github.com/ahky900-art/advertisement")
    doc.add_paragraph("Live dashboard: https://ahky900-art.github.io/advertisement/")
    doc.add_paragraph("Note: This is an evidence-based draft generated from saved server records. "
                      "It is NOT a proof of 100 net orders, actual profit accounting, "
                      "or external API execution. Attach audited sources and the video before submission.")
    doc.add_page_break()
    records=summary_data.get("records",{})
    kpi=summary_data.get("kpi") or {}
    base=summary_data.get("baseline") or {}
    heading(doc,1,"Executive Summary & KPI Scorecard","20%")
    doc.add_paragraph("Target: 100 net orders (cancelled and returned orders excluded). "
                      "Profit = Revenue - COGS - Shipping - Platform Fees - Ad Spend.")
    tbl=doc.add_table(rows=1,cols=3);tbl.style="Light Shading Accent 1"
    for i,t in enumerate(("KPI","Baseline","Current / Final")):tbl.rows[0].cells[i].text=t
    keys=[("orders","Net Orders"),("revenue","Gross Revenue"),("net_profit","Net Profit"),
          ("impressions","Exposure"),("clicks","Clicks"),("conversions","Ad Conversions"),
          ("ctr_pct","CTR (%)"),("cvr_pct","CVR (%)"),("roas","Ad-attributed ROAS (x)")]
    for k,label in keys:
        cells=tbl.add_row().cells;cells[0].text=label
        for i,x in enumerate((base,kpi),1):
            v=x.get(k)
            cells[i].text="미확인" if v is None else (f"{v:,.2f}" if isinstance(v,(int,float)) else str(v))
    doc.add_paragraph("Current net-profit calculation: "+val(kpi,"profit_calculation")+
                      " · user-provided figures are not a verified accounting ledger.")
    doc.add_paragraph("Key takeaways (3–5): Evidence required. Include highest-profit SKU, "
                      "failed assumptions, and the most impactful pivot.")
    doc.add_page_break()

    heading(doc,2,"Weekly Progress Timeline","15%")
    for week in range(1,5):
        doc.add_heading("Week "+str(week),level=2)
        r=pick(records,"weekly","week-"+str(week))
        field_items(doc,r,[("end_date","Week end date"),("cumulative_orders","Cumulative net orders"),
                           ("cumulative_net_profit","Cumulative net profit (KRW)"),
                           ("milestone","Major milestone"),("bottleneck","Bottleneck"),
                           ("pivot","Next-week strategic pivot")])
    doc.add_page_break()

    heading(doc,3,"Market Discovery & Product Selection","10%")
    doc.add_paragraph("Hard filters: minimum unit profit (example >= KRW 2,500), "
                      "dispatch lead time <= 2 working days, and supplier reliability.")
    for item in records.get("sourcing",[])[:12]:
        doc.add_heading("SKU: "+val(item.get("payload"),"sku"),level=2)
        field_items(doc,item,[("supplier","Supplier"),("observed_date","Observed on"),
                              ("unit_price","Selling price"),("unit_cost","Unit total cost"),
                              ("lead_days","Dispatch days"),("keyword_volume","Search volume"),
                              ("competitor_price","Competitor price"),
                              ("selection","Selection reason"),("reliability","Supplier reliability")])
    if not records.get("sourcing"):doc.add_paragraph("미확인: SKU-level hard-filter and dated market evidence not submitted.")
    doc.add_page_break()

    heading(doc,4,"Funnel Diagnosis & Before–After Optimization Log","20%")
    doc.add_paragraph("Sales = Exposure × CTR × CVR × AOV. An ad conversion is not "
                      "automatically a net order. 3–4 actual sequential iterations "
                      "with comparable 2–4-day windows are required.")
    for i in range(1,5):
        doc.add_heading("Experiment "+str(i),level=2)
        r=pick(records,"iteration","iteration-"+str(i))
        field_items(doc,r,[("before_period","Before period"),("after_period","After period"),
                          ("problem","Problem identified"),("action","Action actually executed"),
                          ("before_exposure","Before exposure"),("before_clicks","Before clicks"),
                          ("before_conversions","Before conversions"),
                          ("after_exposure","After exposure"),("after_clicks","After clicks"),
                          ("after_conversions","After conversions"),("takeaway","Takeaway")])
    doc.add_page_break()

    heading(doc,5,"AI Agent Architecture & Automation","15%")
    doc.add_paragraph("Architecture: Naver Commerce/Search Ads, supplier/market research, "
                      "Instagram snapshot → deterministic Python/JS profit & guardrail logic "
                      "→ Gemini/OpenAI copywriting → seller review → approval-based external publish APIs.")
    doc.add_paragraph("Read-only analysis and proposed changes are distinct from authenticated "
                      "external publishing. Draft generation alone is not proof of posting.")
    workflow=summary_data.get("publishing") or {}
    for status in ["pending","succeeded","failed","rejected"]:
        doc.add_paragraph(f"Publish drafts [{status}]: {workflow.get(status,0)}")
    for item in records.get("agent_run",[])[:15]:
        doc.add_heading("Agent operation: "+val(item.get("payload"),"task"),level=2)
        field_items(doc,item,[("channel","Channel"),("draft_id","Approved draft ID"),
                              ("external_id","External response ID"),("outcome","Recorded result")])
    doc.add_paragraph("Actual media API permissions and release outcome must be verified in the seller account.")
    doc.add_page_break()

    heading(doc,6,"Ad Optimization & AI Token Economics","10%")
    doc.add_paragraph("Pre-ad contribution margin = Price − COGS − Shipping − Platform fees "
                      "− Packaging − Other variable costs.")
    doc.add_paragraph("Break-even ROAS = Selling price / Pre-ad unit contribution margin. "
                      "Maximum CPC = Pre-ad contribution margin × CVR assumption.")
    if ads:
        doc.add_paragraph("Naver Ads API 30-day window: "+val(ads.get("period"),"since")+
                          " to "+val(ads.get("period"),"until"))
        doc.add_paragraph("Impressions "+val(ads,"impressions")+" / Clicks "+val(ads,"clicks")+
                          " / Ad conversions "+val(ads,"conversions")+
                          ". Orders, spend and attributed revenue were NOT supplied by this API.")
    else:doc.add_paragraph("30-day Naver Ads source: 미확인")
    for item in records.get("token_cost",[])[:10]:
        field_items(doc,item,[("period","Period"),("provider","LLM provider"),
                              ("requests","Requests"),("input_tokens","Input tokens"),
                              ("output_tokens","Output tokens"),("llm_cost_krw","LLM spend (KRW)"),
                              ("api_cost_krw","Other APIs (KRW)"),("hours_saved","Hours saved")])
    for item in records.get("operations",[])[:12]:
        doc.add_paragraph("Incident: "+val(item.get("payload"),"symptom")+
                          " | Cause: "+val(item.get("payload"),"root_cause")+
                          " | Resolution: "+val(item.get("payload"),"resolution"))
    if guardrails:
        doc.add_paragraph("Stop-loss recommendations "+str(guardrails.get("affected_groups",0))+
                          " · execution performed: False (approval required).")
    doc.add_page_break()

    heading(doc,7,"Reproducibility & Deployment Package","10% mandatory")
    doc.add_paragraph("Repository assets: Dockerfile, docker-compose.yml, "
                      ".env.example, schema.sql, seed.sql, OPERATOR_GUIDE.md, "
                      "docs/WALKTHROUGH.md, README.md, and agent-api/reporting.py.")
    doc.add_paragraph("Option A: Docker Compose with PostgreSQL, two FastAPI services and nginx. "
                      "Requires own API keys and local execution verification.")
    doc.add_paragraph("Option B: GitHub Pages static dashboard + Render FastAPI. "
                      "Requires a connected PostgreSQL database and seller authorization.")
    doc.add_paragraph("Required 3–5 minute live demonstration: 미첨부. "
                      "Attach actual unlisted video showing ingestion, agent analysis, "
                      "human approval and external API response.")
    doc.add_paragraph("Important: Source files existing in GitHub does not itself prove "
                      "successful third-party deployment or external API execution.")
    doc.add_page_break()

    heading(doc,8,"1-Week Sprint Plan & Post-Sprint Results","Mandatory if < 100 net orders")
    remaining=kpi.get("remaining_orders")
    if remaining is not None:
        doc.add_paragraph(f"Gap = 100 − {kpi.get('orders',0):g} = {remaining:g} net orders.")
        doc.add_paragraph(f"Required daily run-rate: {remaining/7:.2f} net orders/day.")
    else:doc.add_paragraph("Current net orders: 미확인, remaining gap cannot be verified.")
    doc.add_paragraph("7-day planning must preserve positive net profit and use "
                      "approved ad stop-loss rules. Aspirational sales are not actual orders.")
    for day in range(1,8):
        doc.add_heading("Day "+str(day),level=2)
        r=pick(records,"sprint","day-"+str(day))
        field_items(doc,r,[("date","Date"),("planned_orders","Net order target"),
                          ("actual_orders","Actual net orders"),("actual_profit","Actual net profit"),
                          ("max_ad_spend","Ad spend cap"),("actual_ad_spend","Actual ad spend"),
                          ("intervention","Action taken"),("learning","Outcome")])
    doc.add_page_break()

    doc.add_heading("Validation & Submission Checklist",level=1)
    for item in [
        "Verify net orders against payment ledger and cancelled/returned orders.",
        "Attach 4 weekly source progress reports.",
        "Attach timestamped evidence for 3–4 before/after trials.",
        "Attach source-keyword volume and dated supplier/competitor price observations.",
        "Confirm separate read-only and approved external writing permissions.",
        "Provide actual AI billing and saved labor time evidence.",
        "Record API failures/success receipts with secrets redacted.",
        "Attach working 3–5 minute walkthrough URL.",
        "Submit 10–15-page final Word document by 2026-12-14; if eligible, "
        "7-day outcome resubmission by 2026-12-21."
    ]:
        doc.add_paragraph(item,style="List Bullet")
    doc.add_paragraph("All report event rows are initially verified=false; "
                      "manually entered records cannot be silently relabeled as true external outcomes.")
    stream=BytesIO()
    doc.save(stream)
    stream.seek(0)
    return stream
