/* IMEN491W: server-backed report workflows; no unapproved external writes. */
(function(){
'use strict';
const root=document.getElementById('finalReportApp');if(!root)return;
const S=window.GR1FinalReport;if(!S)return;
const API=(location.hostname==='localhost'||location.hostname==='127.0.0.1')?'http://localhost:8001':'https://guamegi-ai-sales-agent-api.onrender.com',state={token:'',summary:null,ads:null,guardrails:null};
const $=id=>document.getElementById(id);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v===null||v===undefined||v===''||!Number.isFinite(Number(v))?'—':Number(v).toLocaleString('ko-KR',{maximumFractionDigits:2});
const pct=(a,b)=>b>0&&a!=null?((100*a)/b).toFixed(2)+'%':'—';
const krs=n=>n===null||n===undefined?'—':fmt(n)+'원';
const models={
kpi:{name:'1. Executive Summary & KPI Scorecard · 실적 원장',fields:'기준|item_key|choice|final,baseline;순주문|orders|number;판매금액(원)|revenue|number;순이익률(%)|margin_pct|number;원가|cogs|number;배송비|shipping|number;플랫폼 수수료|platform_fees|number;광고비|ad_spend|number;노출|impressions|number;클릭|clicks|number;광고 전환|conversions|number;광고 귀속매출|attributed_revenue|number'},
weekly:{name:'2. Weekly Progress Timeline (1-Month Synthesis)',fields:'주차|week|choice|1,2,3,4;주말 날짜|end_date|date;누적 순주문|cumulative_orders|number;누적 순이익|cumulative_net_profit|number;주요 작업|milestone|text;병목|bottleneck|text;다음 주 전략|pivot|text'},
sourcing:{name:'3. Market Discovery & Product Selection',fields:'상품명/SKU|sku|text;공급사|supplier|text;시장 관측일|observed_date|date;판매가|unit_price|number;원가(전체)|unit_cost|number;배송 리드타임(영업일)|lead_days|number;키워드 검색량|keyword_volume|number;경쟁상품 가격|competitor_price|number;선정/제외 사유|selection|text;공급 신뢰도 근거|reliability|text'},
iteration:{name:'4. Funnel Diagnosis & Before-After Optimization Log',fields:'회차|iteration|choice|1,2,3,4;실험 전 기간|before_period|text;실험 후 기간|after_period|text;문제|problem|text;실제 조치|action|text;전 노출|before_exposure|number;전 클릭|before_clicks|number;전 전환|before_conversions|number;전 AOV|before_aov|number;후 노출|after_exposure|number;후 클릭|after_clicks|number;후 전환|after_conversions|number;후 AOV|after_aov|number;해석|takeaway|text'},
agent_run:{name:'5. AI Agent Architecture & Automation',fields:'실행 일자|run_date|date;채널|channel|choice|NAVER_SMARTSTORE,INSTAGRAM,NAVER_SEARCH_AD,OTHER;실행 작업|task|text;초안 ID|draft_id|text;실제 외부 ID|external_id|text;결과|outcome|choice|DRAFT_ONLY,PENDING_APPROVAL,SUCCEEDED,FAILED,REJECTED;검증 메모|note|text'},
token_cost:{name:'6. Ad Optimization & AI Token Economics',fields:'기간|period|text;모델·제공사|provider|text;요청수|requests|number;입력토큰|input_tokens|number;출력토큰|output_tokens|number;LLM 비용(원)|llm_cost_krw|number;API 비용(원)|api_cost_krw|number;절약 시간|hours_saved|number;시간당 인건비(원)|hourly_labor_krw|number;증빙|evidence|text'},
operations:{name:'6. Ad Optimization & AI Token Economics · 장애 이력',fields:'발생 날짜|incident_date|date;유형|category|choice|API_AUTH,QUOTA,SUPPLIER,SHIPPING,RETURNS,OTHER;장애|symptom|text;원인|root_cause|text;조치|resolution|text;결과|outcome|text'},
other:{name:'7. Reproducibility & Deployment Package (Option A & B)',fields:'증빙 구분|item_key|choice|walkthrough,reproduction;제출 또는 시연 자료 설명|description|text;검증 일자|review_date|date;실제 점검 결과|outcome|text'},
sprint:{name:'8. 1-Week Sprint Action Plan & Post-Sprint Results',fields:'Day|day|choice|1,2,3,4,5,6,7;날짜|date|date;당일 목표 순주문|planned_orders|number;실제 신규 순주문|actual_orders|number;당일 순이익|actual_profit|number;광고비 상한|max_ad_spend|number;실제 광고비|actual_ad_spend|number;실제 조치|intervention|text;교훈|learning|text'}
};
const css='<style>#reportOperations{margin:15px 0;background:#111d36;color:#ebf4ff;border:1px solid #385582;border-radius:12px;padding:16px;font-size:12px}#reportOperations h2{font-size:18px;margin:0 0 8px}#reportOperations h3{font-size:13px;margin:0 0 9px;color:#ddecff}#reportOperations small{color:#aabddc;line-height:1.6}#reportOperations .rp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:12px 0}#reportOperations .rp-panel{background:#1b2b49;border:1px solid #354b71;padding:13px;border-radius:9px;min-width:0}#reportOperations .rp-actions{display:flex;gap:7px;flex-wrap:wrap;margin:9px 0}#reportOperations button{background:#285590;color:#fff;border:1px solid #4b84c6;border-radius:7px;padding:9px;cursor:pointer;font-size:11px;font-weight:700}#reportOperations button:disabled{opacity:.5}#reportOperations input,#reportOperations textarea,#reportOperations select{background:#fff;color:#15213d;border-radius:7px;border:1px solid #adc3de;width:100%;padding:8px;font-size:12px}#reportOperations label{font-size:11px;color:#bed2ee;display:flex;flex-direction:column;gap:4px}#reportOperations .rp-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin:12px 0}#reportOperations .rp-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0;border-bottom:1px solid #334563;padding-bottom:7px}#reportOperations .rp-pills{display:flex;flex-wrap:wrap;gap:6px}#reportOperations .rp-pill{background:#31577d;border-radius:10px;padding:4px 7px;font-size:10px}#reportOperations .rp-metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#reportOperations .rp-metrics>div{border-radius:9px;background:#263c60;padding:9px}#reportOperations .rp-metrics b{display:block;font-size:19px;margin-top:6px}#reportOperations .rp-note{background:#2b3554;border-left:3px solid #f8bf69;padding:9px;border-radius:6px;color:#d2ddef;line-height:1.7;margin:8px 0}#reportOperations .rp-weekchart{display:flex;height:110px;align-items:flex-end;gap:8px}#reportOperations .rp-w{flex:1;text-align:center}#reportOperations .rp-w i{display:block;background:linear-gradient(#45e7c6,#2b8cd1);margin:5px auto 2px;width:60%;min-height:3px;border-radius:5px 5px 0 0}#reportOperations .rp-raw{font-size:11px;line-height:1.8}#reportOperations .rp-overflow{overflow:auto;max-height:190px}</style>';
const html='<div id="reportOperations"><h2>평가항목별 구현 현황 및 제출 근거</h2><small>최종보고서와 동일한 7개 평가항목의 단일 진척도입니다. 발표용 실측 및 자체 점검 결과는 인증 없이 확인할 수 있습니다.</small>'+
'<div class="rp-panel" style="margin-top:12px"><div class="rp-grid"><label>판매자 인증 토큰 (AGENT_ACTION_TOKEN)<input id="rpToken" type="password" autocomplete="off" placeholder="보고서 기록 조회·저장에 필요"></label><div><h3>서버 작업</h3><div class="rp-actions"><button id="rpConnect">기록 불러오기</button><button id="rpAds">30일 광고 조회</button><button id="rpGuardrail">손절 권고 계산</button></div></div></div><div class="rp-note" id="rpMessage">서버 인증 후 최신 증빙 기록과 실제 API 수치를 가져옵니다.</div></div>'+
'<div class="rp-panel" style="margin-top:12px"><div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px"><h3>평가 항목별 진척도</h3><small>평가 항목명을 클릭하면 해당 상세 화면으로 이동합니다.</small><span id="rpRubricStatus" class="rp-pill">12.14 자체 점검</span></div><div id="rpRubricTotals" class="rp-metrics"><div><small>평가 진척도</small><b>확인 중</b></div><div><small>판매량 KPI</small><b>별도 관리</b></div></div><div id="rpRubricRows" style="margin-top:11px"></div><div class="rp-note">광고 예산 배분·AI 시간 절감·Docker 독립 검증을 반영했습니다. 기존 1·2·4·6의 묶음 항목을 세분화하고 항목별 충족 수 ÷ 점검 수 × 교수 배점을 합산했습니다. 세부 정산·구매원가는 비공개 보고서에만 수록했습니다.</div></div><details id="rpAdvanced" style="margin-top:14px;border:1px solid #dce6f2;border-radius:10px;padding:11px;background:#fafcff"><summary style="cursor:pointer;color:#1d4779;font-weight:700;font-size:13px">상세 지표 · 주간 기록 · 증빙 저장 · Word 출력 (펼치기)</summary><div style="height:8px"></div><div class="rp-grid"><div class="rp-panel"><h3>1. Executive Summary & KPI Scorecard</h3><div id="rpKpi" class="rp-metrics"><div>판매량 (묶음 환산)<b>7/100개</b><small>유효 결제 6건 + 묶음 1개</small></div><div>순매출<b>KPI 카드 참조</b></div><div>광고 전 이익<b>보고서 참조</b></div></div><small id="rpKpiSource">11.14–12.13 판매 원장 · 12.14 최종보고서</small></div><div class="rp-panel"><h3>2. Weekly Progress Timeline (1-Month Synthesis)</h3><div id="rpWeeks" class="rp-weekchart"><small>최종보고서 W10–W13 및 마감</small></div></div><div class="rp-panel"><h3>4. Funnel Diagnosis & Before-After Optimization Log</h3><div id="rpIterations" class="rp-raw">최종보고서 5단계 개선 로그</div></div><div class="rp-panel"><h3>5. AI Agent Architecture & Automation</h3><div id="rpPublishing" class="rp-raw">실제 DB 기록을 조회합니다.</div></div><div class="rp-panel"><h3>6. Ad Optimization & AI Token Economics · 30일</h3><div id="rpAdMetrics" class="rp-raw">네이버 광고 API 조회 전</div><div id="rpGuardrailResult" class="rp-note">광고 중단은 자동 실행하지 않습니다.</div></div><div class="rp-panel"><h3>3. Market Discovery & Product Selection</h3><div id="rpSourcingDetail" class="rp-raw"><p>6건(5개 SKU) 구매원가 대조 및 동일수산 직접 협의 완료. 공급가와 구매 영수증은 비공개 국문·영문 보고서 Sourcing Cost Evidence에 수록했습니다.</p><button type="button" data-rp-open-detail="products">상품 분석 보기</button></div></div><div class="rp-panel"><h3>6. Ad Optimization & AI Token Economics — 작업시간</h3><div id="rpEconomicsDetail" class="rp-raw"><p>CapCut 영상 30분 → Muse 5분: 25분 절약(83.3%). 경쟁사 개별 방문 60분 → Muse/Gemini 5분: 55분 절약(91.7%). 합계 90분 → 10분: 80분 절약(88.9%). 팀 제공 시간으로 실제 반복 측정은 별도.</p><p>직접 LLM 비용 없이 운영. 광고 충전액 균등 배분과 실제 소진 구분은 비공개 보고서 참조.</p></div></div><div class="rp-panel"><h3>7. Reproducibility & Deployment Package (Option A & B)</h3><div id="rpReproDetail" class="rp-raw"><p>독립 Docker Compose: 웹·광고 API·에이전트 API·PostgreSQL 검증 통과. 회귀 검사 및 Word 생성 테스트 통과. 3분 35초 최신 시연 MP4는 보고서와 별도 제공.</p><a href="https://github.com/ahky900-art/advertisement/actions/runs/49232382754" target="_blank" rel="noopener">독립 검증 결과 보기</a> · <a href="https://github.com/ahky900-art/advertisement" target="_blank" rel="noopener">재현 저장소</a></div></div><div class="rp-panel"><h3>8. 7-Day Sprint & Summary</h3><div id="rpSprint" class="rp-raw">100개 목표 대비 잔여 93개 / 하루 평균 13.29개 필요</div><div class="rp-raw"><b>자체 평가 91.8% → 100% 목표 (증빙 충족 시)</b><ol><li>12.15 광고 소진액·잔액 대조</li><li>12.16 환불·배송비 및 주차별 손익 검산</li><li>12.17 Instagram 링크·유입·주문 귀속 검증</li><li>12.18 AI 비용·토큰·작업시간 반복 측정</li><li>12.19 양수 마진 SKU 판매 확대</li><li>12.20 API·Compose·영상 권한·링크 점검</li><li>12.21 실제 결과 대조 및 평가 재검증</li></ol><small>판매 KPI와 자체 평가 100%는 별도. 증빙이 없는 항목은 완료 처리하지 않음.</small></div></div></div>'+
'<div class="rp-panel"><h3>평가 항목별 증빙 영구 저장</h3><div class="rp-grid"><label>항목 선택<select id="rpKind">'+Object.entries(models).map(([k,v])=>'<option value="'+k+'">'+esc(v.name)+'</option>').join('')+'</select></label><label>출처<select id="rpSource"><option value="seller_provided">사용자 제공 (검증 전)</option><option value="smartstore_export">스마트스토어 내보내기</option><option value="coupang_export">쿠팡 내보내기</option><option value="naver_ads_export">네이버 광고 자료</option><option value="supplier_document">공급처 문서</option><option value="manual_platform_check">플랫폼 직접 조회</option></select></label><label>증빙 링크 (선택)<input id="rpEvidence" type="url" placeholder="https://..."></label></div><div id="rpForm" class="rp-form"></div><div class="rp-actions"><button id="rpPrefill">최종 원장 KPI 불러오기</button><button id="rpSave">서버에 증빙 저장</button><button id="rpExport">기록 JSON 다운로드</button><button id="rpWord">8개 평가항목 Word 초안 생성</button></div><div id="rpRecords" class="rp-pills"></div></div>'+
'<div class="rp-panel" style="margin-top:12px"><h3>6. 마진 · 손익분기 ROAS · 최대 CPC 계산</h3><div class="rp-form"><label>판매가<input id="rpPrice" type="number" placeholder="판매가 입력"></label><label>상품 원가<input id="rpCogs" type="number"></label><label>실제 배송비<input id="rpShipping" type="number"></label><label>플랫폼 수수료<input id="rpFees" type="number"></label><label>포장·기타 가공비<input id="rpPack" type="number"></label><label>기타 변동비<input id="rpOther" type="number"></label><label>전환율 CVR(%)<input id="rpCvr" type="number" value="0.8"></label></div><button id="rpCalculate">손익분기 ROAS 계산</button><div id="rpEconomics" class="rp-note">확인된 원가·수수료를 모두 입력하세요. 빈값을 0으로 간주하지 않습니다.</div></div><div class="rp-note">이 화면의 저장/계산 기능은 평가용 증거 수집입니다. 실제 판매·실험·시연 자료는 추가 검증이 필요합니다.</div></details></div>';
const lightStyle='<style>'+
'#reportOperations{background:#fff!important;border:1px solid #e0e8f3!important;color:#172a47!important;box-shadow:0 3px 12px #183c6a0a}'+
'#reportOperations h2,#reportOperations h3{color:#1a3256!important}'+
'#reportOperations small{color:#7586a0!important}'+
'#reportOperations .rp-panel{background:#f8faff!important;border-color:#e2e9f4!important}'+
'#reportOperations .rp-row{color:#334d70!important;border-color:#e0e7f2!important}'+
'#reportOperations .rp-note{background:#f3f7fd!important;color:#526581!important;border-left-color:#efa642!important}'+
'#reportOperations label{color:#61738e!important}'+
'#reportOperations .rp-metrics>div{background:#eef4fc!important;color:#17385c!important}'+
'#reportOperations .rp-metrics b{color:#193a64!important}'+
'#reportOperations .rp-pill{background:#e3efff!important;color:#245ea2!important}'+
'#reportOperations .rp-missing{background:#fff8ee;color:#99632b;font-size:11px;line-height:1.7;padding:8px 10px;border-radius:8px}'+
'#reportOperations .rp-done{background:#eaf8f3;color:#117a58;font-size:11px;padding:8px 10px;border-radius:8px}'+
'#reportOperations .rp-weekchart span{color:#51637d!important}'+
'#reportOperations .rp-rubric-item button{background:#2378f5;border-color:#2378f5}'+
'#reportOperations .rp-item-jump{white-space:normal;text-align:left;line-height:1.4;background:transparent!important;border:none!important;color:#64152f!important;font:inherit;font-weight:800;padding:0!important;text-decoration:underline;cursor:pointer}'+ '#reportOperations .rp-selected{outline:3px solid #f7ba24;scroll-margin-top:16px}'+ '</style>';
const scoreStyle='<style>'+
'#reportOperations{font-family:"Noto Sans KR","Malgun Gothic",Inter,Arial,sans-serif;color:#292327!important;border-radius:4px!important}'+
'#reportOperations h2{background:#9d164f!important;color:#fff!important;border-left:5px solid #f7ba24;padding:10px 12px;font-size:21px;font-weight:900}'+
'#reportOperations h3{color:#64152f!important;font-size:16px;font-weight:800}'+
'#reportOperations .rp-panel{background:#fbf8f9!important;border-color:#e0cfd6!important}'+
'#reportOperations .rp-pill{background:#f4e9ee!important;color:#64152f!important}'+
'#reportOperations .rp-metrics>div{background:#f5eaf0!important;color:#64152f!important;border-radius:2px}'+
'#reportOperations .rp-metrics b{color:#9d164f!important;font-size:25px;font-weight:900}'+
'#reportOperations .rp-metrics .rps-score b{font-size:32px}'+
'#reportOperations .rps-score b span{font-size:16px;color:#62595c}'+
'#reportOperations .rp-note{background:#f8edf2!important;color:#292327!important;border-left-color:#f7ba24!important}'+
'#reportOperations small{color:#62595c!important}'+
'#reportOperations .rps-head,#reportOperations .rps-row{display:grid;grid-template-columns:1.25fr .9fr 1.9fr 1.9fr;gap:14px;align-items:start;padding:11px 13px}'+
'#reportOperations .rps-head{background:#9d164f;color:white;font-weight:800;border-left:4px solid #f7ba24;font-size:13px}'+
'#reportOperations .rps-row{font-size:13px;line-height:1.55;color:#292327;background:#faf7f8;border-bottom:1px solid #e4d7dd}'+
'#reportOperations .rps-row:nth-of-type(even){background:#f2edef}'+
'#reportOperations .rps-title b{display:block;color:#64152f;font-size:14px;font-weight:850}'+
'#reportOperations .rps-title small{display:block;margin-top:3px}'+
'#reportOperations .rps-progress b{font-size:19px;color:#9d164f;font-weight:900}'+
'#reportOperations .rps-track{height:8px;margin:4px 0;background:#e7dce1;overflow:hidden}'+
'#reportOperations .rps-track i{display:block;height:100%;background:#9d164f}'+
'#reportOperations .rps-row details{margin-top:4px;font-size:11px;color:#62595c}'+
'#reportOperations .rps-row details summary{cursor:pointer;color:#64152f;font-weight:700}'+
'#reportOperations .rps-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:5px}'+
'#reportOperations button,#reportOperations .rp-rubric-item button{background:#9d164f!important;border-color:#9d164f!important;border-radius:3px;padding:5px 9px}'+
'@media(max-width:900px){#reportOperations .rps-head{display:none}#reportOperations .rps-row{grid-template-columns:1fr 1fr}#reportOperations .rp-metrics{grid-template-columns:1fr 1fr}}'+
'@media(max-width:550px){#reportOperations .rps-row{grid-template-columns:1fr}#reportOperations .rp-metrics{grid-template-columns:1fr}}'+
'</style>';
root.insertAdjacentHTML('beforeend',css+lightStyle+scoreStyle+html);
// Snapshot and assessment are open for presentation. Keep protected server tools in a collapsed operator-only section.
const authPanel=$('rpToken').closest('.rp-panel');
const operator=document.createElement('details');operator.id='rpOperator';operator.style.cssText='margin-top:12px;border:1px solid #dce6f2;border-radius:10px;padding:9px;background:#fafcff';
const operatorSummary=document.createElement('summary');operatorSummary.textContent='운영자 전용 · 서버 기록 조회/저장 (선택)';operatorSummary.style.cssText='cursor:pointer;color:#60718d;font-size:12px;font-weight:700';
operator.appendChild(operatorSummary);operator.appendChild(authPanel);$('rpAdvanced').appendChild(operator);
function say(v,fail=false){if(fail&&$('rpOperator'))$('rpOperator').open=true;$('rpMessage').textContent=v;$('rpMessage').style.borderLeftColor=fail?'#ee8191':'#41debb';}
function renderForm(){
 const kind=$('rpKind').value,rows=models[kind].fields.split(';');
 $('rpForm').innerHTML=rows.map(x=>{const [label,key,type,values]=x.split('|');
 const field=type==='choice'?'<select data-rp="'+key+'">'+values.split(',').map(y=>'<option value="'+esc(y)+'">'+esc(y)+'</option>').join('')+'</select>':'<input data-rp="'+key+'" type="'+(type==='number'?'number':type==='date'?'date':'text')+'" '+(type==='number'?'step="any"':'')+'>';
 return '<label>'+esc(label)+field+'</label>';}).join('');
 $('rpPrefill').style.display=kind==='kpi'?'inline-block':'none';
 if(kind==='sprint')$('rpForm').querySelector('[data-rp="planned_orders"]').value=14;
}
$('rpKind').addEventListener('change',renderForm);renderForm();
$('rpPrefill').addEventListener('click',()=>{
 $('rpKind').value='kpi';renderForm();
 for(const [k,v] of Object.entries({orders:S.orders})){
  const e=$('rpForm').querySelector('[data-rp="'+k+'"]');if(e)e.value=v;
 }
 $('rpSource').value='smartstore_export';say('11.14–12.13 유효 결제 건수를 불러왔습니다. 비공개 보고서에서 정산·원가·광고비를 확인하고 직접 입력하세요. 광고 기간은 별도입니다.');
});
async function call(path,opts={}){
 if(!state.token)throw Error('판매자 토큰을 입력하고 기록 불러오기를 실행하세요.');
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),65000);
 try{
  const r=await fetch(API+path,{...opts,signal:ctl.signal,cache:'no-store',headers:{'Authorization':'Bearer '+state.token,'Accept':'application/json',...(opts.body?{'Content-Type':'application/json'}:{})}});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(typeof d.detail==='string'?d.detail:'HTTP '+r.status);
  return d;
 }finally{clearTimeout(timer);}
}
const rubric=[
 {id:1,title:'Executive Summary & KPI Scorecard',weight:20,checks:[['최종 매출/순이익률 데이터 기록',r=>has(r,'kpi',x=>x.item_key==='final'&&valid(x.payload,'revenue','margin_pct'))],['Baseline 매출 및 측정 기간 근거',r=>has(r,'kpi',x=>x.item_key==='baseline'&&valid(x.payload,'revenue')&&!!x.evidence_url)],['취소/반품·원가 정산 근거',r=>has(r,'kpi',x=>x.item_key==='final'&&valid(x.payload,'cogs','shipping','platform_fees','ad_spend')&&!!x.evidence_url)],['매출 및 비용 원본 근거자료',r=>has(r,'kpi',x=>x.item_key==='final'&&valid(x.payload,'revenue')&&!!x.evidence_url)]]},
 {id:2,title:'Weekly Progress Timeline (1-Month Synthesis)',weight:15,checks:[['W1~W4 전체 기록',r=>(r.records?.weekly||[]).filter(x=>valid(x.payload,'cumulative_orders','cumulative_net_profit','milestone','bottleneck','pivot')).length>=4],['주간 실적 증빙 링크 4개',r=>(r.records?.weekly||[]).filter(x=>!!x.evidence_url&&valid(x.payload,'week')).length>=4]]},
 {id:3,title:'Market Discovery & Product Selection',weight:10,checks:[['공급사·원가·배송 선정기준',r=>has(r,'sourcing',x=>valid(x.payload,'sku','supplier','unit_price','unit_cost','lead_days'))],['검색량·경쟁가 시점 및 근거',r=>has(r,'sourcing',x=>!!x.evidence_url&&valid(x.payload,'observed_date','keyword_volume','competitor_price','selection'))]]},
 {id:4,title:'Funnel Diagnosis & Before-After Optimization Log',weight:20,checks:[['실제 Before/After 3회 기록',r=>(r.records?.iteration||[]).filter(x=>valid(x.payload,'before_period','after_period','action','before_exposure','before_clicks','before_conversions','after_exposure','after_clicks','after_conversions')).length>=3],['4회차 개선과 해석',r=>has(r,'iteration',x=>Number(x.payload.iteration)===4&&valid(x.payload,'takeaway'))],['실험 근거 3개 이상',r=>(r.records?.iteration||[]).filter(x=>!!x.evidence_url).length>=3]]},
 {id:5,title:'AI Agent Architecture & Automation',weight:15,checks:[['실제 승인 대기 → 외부 실행 성공 기록',r=>Number(r.publishing?.succeeded)>0],['외부 매체 게시 ID 및 근거',r=>has(r,'agent_run',x=>x.payload.outcome==='SUCCEEDED'&&valid(x.payload,'external_id','draft_id')&&!!x.evidence_url)],['AI 생성·사용 결과 추적',r=>has(r,'agent_run',x=>valid(x.payload,'channel','task','run_date'))]]},
 {id:6,title:'Ad Optimization & AI Token Economics',weight:10,checks:[['원가·광고비 반영한 이익',r=>has(r,'kpi',x=>x.item_key==='final'&&valid(x.payload,'cogs','shipping','platform_fees','ad_spend'))],['토큰·실지출·절감 시간',r=>has(r,'token_cost',x=>valid(x.payload,'input_tokens','output_tokens','llm_cost_krw','api_cost_krw','hours_saved'))],['실제 광고 최적화 전후 근거',r=>has(r,'iteration',x=>!!x.evidence_url&&valid(x.payload,'before_clicks','after_clicks','before_conversions','after_conversions'))]]},
 {id:7,title:'Reproducibility & Deployment Package (Option A & B)',weight:10,checks:[['서버 보고서 기록 생성',r=>Object.values(r.record_counts||{}).reduce((a,b)=>a+b,0)>0],['운영·검증 문제해결 기록',r=>has(r,'operations',x=>valid(x.payload,'symptom','root_cause','resolution'))],['3–5분 시연 영상 URL',r=>has(r,'other',x=>x.item_key==='walkthrough'&&!!x.evidence_url)],['서버 실행 성공 기록',r=>Number(r.publishing?.succeeded)>0]]}
];
function valid(p,...fields){return fields.every(k=>p&&Object.prototype.hasOwnProperty.call(p,k)&&p[k]!==null&&p[k]!==undefined&&String(p[k]).trim()!=='');}
function has(r,kind,fn){return (r.records?.[kind]||[]).some(fn);}
const rubricAction={
 1:{kind:'kpi',hint:'최종·기준선 순주문/매출을 기록하고 실제 주문·정산 원본 링크와 원가·배송·수수료·광고비를 첨부하세요.'},
 2:{kind:'weekly',hint:'Week 1~4 각각 누적 실적·병목·피벗을 기록하고 주간 보고서의 근거 링크를 등록하세요.'},
 3:{kind:'sourcing',hint:'SKU의 공급가·배송 리드타임·검색량·경쟁가격과 관측일을 기록하고 실제 관측 URL을 첨부하세요.'},
 4:{kind:'iteration',hint:'서로 다른 기간의 실제 변경 전후 노출·클릭·전환을 최소 3회 기록하고 가능하면 4회차까지 등록하세요.'},
 5:{kind:'agent_run',hint:'상품추천 탭에서 AI 상품명·이미지 프롬프트 생성 → 검토함 저장을 실행하세요. 외부 상품등록·Instagram 게시 성공을 주장하려면 판매자 승인 후 채널 API 성공 ID를 확인하세요.',page:'recommendations'},
 6:{kind:'token_cost',hint:'실제 청구 토큰과 비용, 원가·광고비, 최적화 전후 성과 및 절약 시간을 근거와 함께 등록하세요.'},
 7:{kind:'other',hint:'실제 3~5분 시연 영상 URL을 등록하고 Docker·배포·실행 성공 로그를 증빙하세요.'}
};
function navigateRubric(id){
 const c=rubricAction[id];if(!c)return;
 const select=$('rpKind');select.value=c.kind;renderForm();
 if(id===7){const el=$('rpForm').querySelector('[data-rp="item_key"]');if(el)el.value='walkthrough';}
 $('rpEvidence').focus({preventScroll:true});
 $('rpForm').scrollIntoView({behavior:'smooth',block:'center'});
 say('['+id+'번 보완] '+c.hint);
}
// The report and dashboard use the same single assessment checklist.
function renderRubric(r,unavailable=false){
 const target=$('rpRubricRows'),totals=$('rpRubricTotals'),status=$('rpRubricStatus');
 if(!target||!totals||!status)return;
 const points=S.rubric.reduce((sum,q)=>sum+q.weight*q.checks[0]/q.checks[1],0);
 const nDone=S.rubric.reduce((sum,q)=>sum+q.checks[0],0),nTotal=S.rubric.reduce((sum,q)=>sum+q.checks[1],0);
 totals.innerHTML='<div class="rps-score"><small>평가 진척도</small><b>'+points.toFixed(1)+' <span>/ 100</span></b><small>7개 평가항목 · 실제 결과 확인</small></div>'+
 '<div><small>충족 점검</small><b>'+nDone+' / '+nTotal+'</b><small>배점 가중 계산</small></div>'+
 '<div><small>판매 목표 (묶음 환산)</small><b>'+S.salesUnits+' / 100개</b><small>잔여 '+S.sprint.remaining+'개 · 유효 결제 '+S.orders+'건</small></div>';
 status.textContent='12.14 구매확정·원가 검증 반영 · 서버 '+(unavailable?'미조회':'조회됨');
 target.innerHTML='<div class="rps-head"><span>평가 항목 / 배점</span><span>진척도</span><span>확인된 결과 · 데이터</span><span>남은 검증 및 보완</span></div>'+S.rubric.map(ev=>{
  const q=rubric.find(x=>x.id===ev.id),action=rubricAction[ev.id],a=ev.checks[0],b=ev.checks[1],pct=Math.round(a/b*100);
  const pendingServer=unavailable?[]:q.checks.filter(([label,fn])=>!Boolean(fn(r))).map(([label])=>label);
  return '<article class="rp-rubric-item rps-row">'+
   '<div class="rps-title"><button type="button" class="rp-item-jump" data-rp-view="'+ev.id+'">'+ev.id+'. '+esc(q.title)+' ↗</button><small>'+ev.weight+'점 배점</small></div>'+
   '<div class="rps-progress"><b>'+pct+'%</b> <small>('+a+'/'+b+')</small><div class="rps-track" role="progressbar" aria-label="'+esc(q.title)+' 진척도" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i></div></div>'+
   '<div class="rps-result">'+esc(ev.data)+'<details><summary>완료 항목 '+a+'개</summary><ul>'+ev.done.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></details></div>'+
   '<div class="rps-pending">'+(ev.pending.length?ev.pending.map(esc).join(' · '):'<b style="color:#136b4d">완료 (정의된 범위)</b>')+
   '<div class="rps-actions"><button type="button" data-rp-fix="'+ev.id+'">보완 입력</button>'+(action.page?'<button type="button" data-rp-open="'+action.page+'">상품추천 열기</button>':'')+'</div>'+
   (pendingServer.length?'<details><summary>서버 기록 보완 (별도)</summary>'+pendingServer.map(esc).join(' · ')+'</details>':'')+'</div></article>';
 }).join('');
 target.querySelectorAll('[data-rp-view]').forEach(el=>el.addEventListener('click',()=>viewAssessment(Number(el.dataset.rpView))));
 target.querySelectorAll('[data-rp-fix]').forEach(el=>el.addEventListener('click',()=>navigateRubric(Number(el.dataset.rpFix))));
 target.querySelectorAll('[data-rp-open]').forEach(el=>el.addEventListener('click',()=>{if(typeof window.go==='function')window.go(el.dataset.rpOpen);else say('왼쪽의 상품 및 SNS 콘텐츠 자동화 메뉴를 여세요.');}));
}

function render(){
 const d=state.summary;if(!d)return;
 renderRubric(d);
 const k=d.kpi;
 $('rpKpiSource').textContent='12.14 원장 기준 고정 · 서버 기록 '+(k?'별도 조회됨 (재대조 필요)':'없음')+' · 과거 서버값은 최종 KPI에 자동 적용하지 않습니다.';
 const records=d.records||{};
 renderSnapshotDetails();
 const iterations=records.iteration||[];
 $('rpIterations').innerHTML+=iterations.length?'<small>서버 기록 (원장 대조 전)</small>'+iterations.sort((a,b)=>Number(a.payload.iteration)-Number(b.payload.iteration)).map(x=>'<div class="rp-row"><span>실험 '+esc(x.payload.iteration)+' · '+esc(x.payload.action||'실행 항목 미기록').slice(0,25)+'</span><b>CVR '+pct(x.payload.before_conversions,x.payload.before_clicks)+' → '+pct(x.payload.after_conversions,x.payload.after_clicks)+'</b></div>').join(''):'';
 const p=d.publishing||{};
 $('rpPublishing').innerHTML=[['승인 대기','pending'],['게시 성공','succeeded'],['실행 실패','failed'],['반려','rejected']].map(([label,key])=>'<div class="rp-row"><span>'+label+'</span><b>'+fmt(p[key]||0)+'건</b></div>').join('');
 const sprint=records.sprint||[],done=sprint.reduce((sum,x)=>sum+(Number(x.payload.actual_orders)||0),0),planned=sprint.reduce((sum,x)=>sum+(Number(x.payload.planned_orders)||0),0),remaining=S.sprint.remaining;
 $('rpSprint').innerHTML='<div style="display:flex;flex-wrap:wrap;gap:9px;align-items:center"><b>잔여 '+fmt(remaining)+'개</b><span>서버 계획 '+fmt(planned)+'건</span><span>서버 순주문 기록 (묶음 환산 전) '+fmt(done)+'건</span></div><small>필요 일평균 '+(remaining/7).toFixed(2)+'개 · 묶음 환산 판매 목표</small>';
 $('rpRecords').innerHTML=Object.entries(d.record_counts||{}).map(([name,count])=>'<span class="rp-pill">'+esc(name)+': '+fmt(count)+'</span>').join('');
}
async function summary(){
 state.summary=await call('/agent/report/summary');render();
 say('PostgreSQL 증빙 기록 조회 완료 · 모든 수기 기록의 실제 거래 검증은 별도입니다.');
}
async function ads(){
 const d=await call('/agent/report/ads-30d');state.ads=d;
 $('rpAdMetrics').innerHTML='<div class="rp-row"><span>기간</span><b>'+esc(d.period.since)+'~'+esc(d.period.until)+'</b></div><div class="rp-row"><span>노출</span><b>'+fmt(d.impressions)+'</b></div><div class="rp-row"><span>클릭/CTR</span><b>'+fmt(d.clicks)+' / '+pct(d.clicks,d.impressions)+'</b></div><div class="rp-row"><span>전환/CVR</span><b>'+fmt(d.conversions)+' / '+pct(d.conversions,d.clicks)+'</b></div><small>광고 API 측정 기간 · 광고 전환수는 순주문수와 다릅니다.</small>';
 say('최근 30일 광고 API 조회 완료.');
}
async function guard(){
 if(!confirm('실제 광고 변경 없이 30회 이상 클릭·전환 0건 광고그룹을 분석할까요?'))return;
 const d=await call('/agent/report/guardrails/evaluate',{method:'POST',body:JSON.stringify({min_clicks_zero_conversion:30,period_days:30})});
 state.guardrails=d;
 $('rpGuardrailResult').innerHTML='광고 중단 권고 '+fmt(d.affected_groups)+'건 · 데이터 미확인 그룹 '+fmt(d.insufficient_metric_groups)+'건 · 실제 중단 미실행'+(d.recommendations||[]).map(x=>'<div class="rp-row"><span>'+esc(x.group_name)+'</span><b>'+fmt(x.clicks)+'클릭 / '+fmt(x.conversions)+'전환</b></div>').join('');
 say('검토용 손절 권고 저장 완료. 광고계정 변경은 없습니다.');
}
function recordKey(kind,payload){
 if(kind==='kpi')return payload.item_key||'final';
 if(kind==='other')return payload.item_key||'walkthrough';
 if(kind==='weekly')return 'week-'+(payload.week||'1');
 if(kind==='iteration')return 'iteration-'+(payload.iteration||'1');
 if(kind==='sprint')return 'day-'+(payload.day||'1');
 if(kind==='sourcing')return 'sku-'+String(payload.sku||'unknown').replace(/[^a-zA-Z0-9가-힣._-]/g,'-').slice(0,46);
 return kind+'-'+Date.now();
}
async function save(){
 const kind=$('rpKind').value,payload={};
 $('rpForm').querySelectorAll('[data-rp]').forEach(e=>{if(e.value.trim()!=='')payload[e.dataset.rp]=e.type==='number'?Number(e.value):e.value;});
 if(Object.keys(payload).length===0)throw Error('저장할 내용이 없습니다.');
 const body={kind,item_key:recordKey(kind,payload),payload,source:$('rpSource').value,evidence_url:$('rpEvidence').value.trim()||null};
 const d=await call('/agent/report/events',{method:'POST',body:JSON.stringify(body)});
 say('서버 저장 완료 · ID '+d.id+' · 상태: 출처 검증 대기');
 await summary();
}
function download(){
 if(!state.summary)throw Error('기록을 먼저 조회하세요.');
 const blob=new Blob([JSON.stringify({summary:state.summary,ads:state.ads,guardrails:state.guardrails,exported_at:new Date().toISOString()},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='IMEN491W_Report_Records.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function economics(){
 const inputs=[['price','rpPrice'],['cogs','rpCogs'],['shipping','rpShipping'],['fees','rpFees'],['packaging','rpPack'],['other','rpOther'],['expected_cvr_pct','rpCvr']];
 if(inputs.some(([,id])=>$(id).value.trim()===''))throw Error('모든 실제 원가 항목을 입력하세요. 해당 없으면 0을 입력하세요.');
 const query=new URLSearchParams(inputs.map(([name,id])=>[name,$(id).value.trim()])).toString();
 const d=await call('/agent/report/economics?'+query);
 $('rpEconomics').textContent=d.negative_margin?'역마진: '+krs(d.margin_before_ads)+' · 광고 집행 전에 원가 또는 가격 재검토':'광고 전 공헌이익 '+krs(d.margin_before_ads)+' · 손익분기 ROAS '+fmt(d.break_even_roas)+'배 · 손익분기 최대 CPC '+krs(d.max_cpc)+' (CVR 가정 기반)';
}
function bind(id,fn){
 $(id).addEventListener('click',async()=>{const b=$(id);b.disabled=true;try{await fn();}catch(e){say('실행 실패: '+e.message,true);}finally{b.disabled=false;}});
}
async function exportWord(){
 if(!state.token)throw Error('보고서 다운로드에는 판매자 인증 토큰이 필요합니다.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),80000);
 try {
  say('서버의 실제 기록을 기준으로 Word 문서를 생성 중입니다.');
  const r=await fetch(API+'/agent/report/export.docx',{headers:{Authorization:'Bearer '+state.token},signal:controller.signal,cache:'no-store'});
  if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(typeof e.detail==='string'?e.detail:'HTTP '+r.status);}
  const blob=await r.blob();
  if(blob.size<1000)throw Error('보고서 응답 파일이 너무 작습니다.');
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='IMEN491W_Evidence_Based_Report.docx';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
  say('Word 초안을 내려받았습니다. 10–15페이지 분량·실제 실행 증빙·원장 검증 여부를 제출 전 확인하세요.');
 }finally{clearTimeout(timer);}
}
bind('rpConnect',async()=>{state.token=$('rpToken').value.trim();await summary();});
bind('rpAds',ads);bind('rpGuardrail',guard);bind('rpSave',save);bind('rpExport',async()=>download());bind('rpCalculate',economics);
bind('rpWord',exportWord);
// Show each rubric bar and required action before seller sign-in, without treating hidden records as failures.
function viewAssessment(id){
 const advanced=$('rpAdvanced');advanced.open=true;
 const anchors={1:'rpKpi',2:'rpWeeks',3:'rpSourcingDetail',4:'rpIterations',5:'rpPublishing',6:'rpEconomicsDetail',7:'rpReproDetail',8:'rpSprint'};
 const node=$(anchors[id]);if(!node)return;
 const panel=node.closest('.rp-panel')||node;
 panel.querySelector('h3')?.setAttribute('tabindex','-1');
 panel.scrollIntoView({behavior:'smooth',block:'start'});
 panel.querySelector('h3')?.focus({preventScroll:true});
 panel.classList.add('rp-selected');setTimeout(()=>panel.classList.remove('rp-selected'),1600);
}
function renderSnapshotDetails(){
 const max=Math.max(...S.weeks.map(x=>x.orders));
 $('rpWeeks').innerHTML=S.weeks.map(w=>'<div class="rp-w"><span>'+w.orders+'건</span><i style="height:'+Math.max(3,w.orders/max*70)+'px"></i><span>'+esc(w.label)+'</span></div>').join('')+'<small>누적 유효 결제 기준 · 마감 판매 수량은 번들 환산 7개</small>';
 $('rpIterations').innerHTML=S.iterations.map((x,i)=>'<div class="rp-row"><span>'+esc(x)+'</span><b>'+String(i+1)+'</b></div>').join('')+'<p>확대 후 견과·크리스피롤·커피 각 유효 판매 1건, 총 3건(유효 결제 6건 기준 50%). 12.01–03 유효 0건 → 12.04–06 1건 → 12.07–09 2건. 신규 고유 고객수 및 광고 인과효과는 별도.</p><a href="https://github.com/ahky900-art/advertisement/blob/main/docs/FUNNEL_MEASUREMENT_TEMPLATE.csv" target="_blank" rel="noopener">전후 측정 양식</a>';
 $('rpAdMetrics').innerHTML='<div class="rp-row"><span>보고서 API 기간</span><b>'+esc(S.ads.period)+'</b></div><div class="rp-row"><span>노출 / 클릭</span><b>'+fmt(S.ads.impressions)+' / '+fmt(S.ads.clicks)+'</b></div><div class="rp-row"><span>CTR / 광고 전환</span><b>'+pct(S.ads.clicks,S.ads.impressions)+' / '+S.ads.conversions+'건</b></div><small>검색광고 API 4개 그룹 스냅샷. 현재 조회는 별도.</small>';
}
root.querySelectorAll('[data-rp-open-detail]').forEach(el=>el.addEventListener('click',()=>{if(typeof window.go==='function')window.go(el.dataset.rpOpenDetail);}));
renderSnapshotDetails();
renderRubric({records:{},record_counts:{},publishing:{},kpi:null},true);
})();