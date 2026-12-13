/* IMEN491W: server-backed report workflows; no unapproved external writes. */
(function(){
'use strict';
const root=document.getElementById('finalReportApp');if(!root)return;
const API=(location.hostname==='localhost'||location.hostname==='127.0.0.1')?'http://localhost:8001':'https://guamegi-ai-sales-agent-api.onrender.com',state={token:'',summary:null,ads:null,guardrails:null};
const $=id=>document.getElementById(id);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v===null||v===undefined||v===''||!Number.isFinite(Number(v))?'—':Number(v).toLocaleString('ko-KR',{maximumFractionDigits:2});
const pct=(a,b)=>b>0&&a!=null?((100*a)/b).toFixed(2)+'%':'—';
const krs=n=>n===null||n===undefined?'—':fmt(n)+'원';
const models={
kpi:{name:'1. 실적 KPI·원가 원장',fields:'기준|item_key|choice|final,baseline;순주문|orders|number;판매금액(원)|revenue|number;순이익률(추정 %)|margin_pct|number;원가|cogs|number;배송비|shipping|number;플랫폼 수수료|platform_fees|number;광고비|ad_spend|number;노출|impressions|number;클릭|clicks|number;광고 전환|conversions|number;광고 귀속매출|attributed_revenue|number'},
weekly:{name:'2. 주차별 누적 실적',fields:'주차|week|choice|1,2,3,4;주말 날짜|end_date|date;누적 순주문|cumulative_orders|number;누적 순이익|cumulative_net_profit|number;주요 작업|milestone|text;병목|bottleneck|text;다음 주 전략|pivot|text'},
sourcing:{name:'3. 소싱·공급사 평가',fields:'상품명/SKU|sku|text;공급사|supplier|text;시장 관측일|observed_date|date;판매가|unit_price|number;원가(전체)|unit_cost|number;배송 리드타임(영업일)|lead_days|number;키워드 검색량|keyword_volume|number;경쟁상품 가격|competitor_price|number;선정/제외 사유|selection|text;공급 신뢰도 근거|reliability|text'},
iteration:{name:'4. 퍼널 전후 개선 실험',fields:'회차|iteration|choice|1,2,3,4;실험 전 기간|before_period|text;실험 후 기간|after_period|text;문제|problem|text;실제 조치|action|text;전 노출|before_exposure|number;전 클릭|before_clicks|number;전 전환|before_conversions|number;전 AOV|before_aov|number;후 노출|after_exposure|number;후 클릭|after_clicks|number;후 전환|after_conversions|number;후 AOV|after_aov|number;해석|takeaway|text'},
agent_run:{name:'5. AI 실행·승인 증빙',fields:'실행 일자|run_date|date;채널|channel|choice|NAVER_SMARTSTORE,INSTAGRAM,NAVER_SEARCH_AD,OTHER;실행 작업|task|text;초안 ID|draft_id|text;실제 외부 ID|external_id|text;결과|outcome|choice|DRAFT_ONLY,PENDING_APPROVAL,SUCCEEDED,FAILED,REJECTED;검증 메모|note|text'},
token_cost:{name:'6. AI 토큰·업무절감',fields:'기간|period|text;모델·제공사|provider|text;요청수|requests|number;입력토큰|input_tokens|number;출력토큰|output_tokens|number;LLM 비용(원)|llm_cost_krw|number;API 비용(원)|api_cost_krw|number;절약 시간|hours_saved|number;시간당 인건비(원)|hourly_labor_krw|number;증빙|evidence|text'},
operations:{name:'6. 실제 장애 해결 이력',fields:'발생 날짜|incident_date|date;유형|category|choice|API_AUTH,QUOTA,SUPPLIER,SHIPPING,RETURNS,OTHER;장애|symptom|text;원인|root_cause|text;조치|resolution|text;결과|outcome|text'},
sprint:{name:'8. 7일 Sprint 실적',fields:'Day|day|choice|1,2,3,4,5,6,7;날짜|date|date;당일 목표 순주문|planned_orders|number;실제 신규 순주문|actual_orders|number;당일 순이익|actual_profit|number;광고비 상한|max_ad_spend|number;실제 광고비|actual_ad_spend|number;실제 조치|intervention|text;교훈|learning|text'}
};
const css='<style>#reportOperations{margin:15px 0;background:#111d36;color:#ebf4ff;border:1px solid #385582;border-radius:12px;padding:16px;font-size:12px}#reportOperations h2{font-size:18px;margin:0 0 8px}#reportOperations h3{font-size:13px;margin:0 0 9px;color:#ddecff}#reportOperations small{color:#aabddc;line-height:1.6}#reportOperations .rp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:12px 0}#reportOperations .rp-panel{background:#1b2b49;border:1px solid #354b71;padding:13px;border-radius:9px;min-width:0}#reportOperations .rp-actions{display:flex;gap:7px;flex-wrap:wrap;margin:9px 0}#reportOperations button{background:#285590;color:#fff;border:1px solid #4b84c6;border-radius:7px;padding:9px;cursor:pointer;font-size:11px;font-weight:700}#reportOperations button:disabled{opacity:.5}#reportOperations input,#reportOperations textarea,#reportOperations select{background:#fff;color:#15213d;border-radius:7px;border:1px solid #adc3de;width:100%;padding:8px;font-size:12px}#reportOperations label{font-size:11px;color:#bed2ee;display:flex;flex-direction:column;gap:4px}#reportOperations .rp-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin:12px 0}#reportOperations .rp-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0;border-bottom:1px solid #334563;padding-bottom:7px}#reportOperations .rp-pills{display:flex;flex-wrap:wrap;gap:6px}#reportOperations .rp-pill{background:#31577d;border-radius:10px;padding:4px 7px;font-size:10px}#reportOperations .rp-metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#reportOperations .rp-metrics>div{border-radius:9px;background:#263c60;padding:9px}#reportOperations .rp-metrics b{display:block;font-size:19px;margin-top:6px}#reportOperations .rp-note{background:#2b3554;border-left:3px solid #f8bf69;padding:9px;border-radius:6px;color:#d2ddef;line-height:1.7;margin:8px 0}#reportOperations .rp-weekchart{display:flex;height:110px;align-items:flex-end;gap:8px}#reportOperations .rp-w{flex:1;text-align:center}#reportOperations .rp-w i{display:block;background:linear-gradient(#45e7c6,#2b8cd1);margin:5px auto 2px;width:60%;min-height:3px;border-radius:5px 5px 0 0}#reportOperations .rp-raw{font-size:11px;line-height:1.8}#reportOperations .rp-overflow{overflow:auto;max-height:190px}</style>';
const html='<div id="reportOperations"><h2>실행·증빙 데이터 센터 <span style="font-size:11px;color:#9ccbe9">Server API + PostgreSQL</span></h2><small>실제 주문 원장·광고 데이터와 판매자 수기 실적을 구분합니다. 인증 토큰은 브라우저에 저장되지 않습니다.</small>'+
'<div class="rp-panel" style="margin-top:12px"><div class="rp-grid"><label>판매자 인증 토큰 (AGENT_ACTION_TOKEN)<input id="rpToken" type="password" autocomplete="off" placeholder="보고서 기록 조회·저장에 필요"></label><div><h3>서버 작업</h3><div class="rp-actions"><button id="rpConnect">기록 불러오기</button><button id="rpAds">30일 광고 조회</button><button id="rpGuardrail">손절 권고 계산</button></div></div></div><div class="rp-note" id="rpMessage">서버 인증 후 최신 증빙 기록과 실제 API 수치를 가져옵니다.</div></div>'+
'<div class="rp-panel" style="margin-top:12px"><div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px"><h3>평가 기준별 정량 증빙 충족도 · 배점 100점</h3><span id="rpRubricStatus" class="rp-pill">DB 연결 후 평가</span></div><div id="rpRubricTotals" class="rp-metrics"><div><small>코드·작동</small><b>검증 중</b></div><div><small>자료 준비율</small><b>미확인</b></div><div><small>판매 목표</small><b>6%</b></div></div><div id="rpRubricRows" style="margin-top:11px"></div><div class="rp-note">이 화면의 수치는 <b>서버에 기록된 증빙 구비율</b>입니다. 교수 평가점수의 예측값이 아닙니다. 기록이 없거나 실제 채널 검증이 없으면 해당 검증 단계는 0건 또는 미확인으로 구분하며, 단순 텍스트 입력만으로 실제 성과 완료 처리하지 않습니다.</div></div>
<div class="rp-grid"><div class="rp-panel"><h3>1. 현재 KPI</h3><div id="rpKpi" class="rp-metrics"><div>주문<b>6/100</b></div><div>매출<b>172,200원</b></div><div>추정 순이익<b>8,610원</b></div></div><small id="rpKpiSource">판매자 제공 실적 · 미검증</small></div><div class="rp-panel"><h3>2. 주간 누적 주문</h3><div id="rpWeeks" class="rp-weekchart"><small>저장된 W1–W4 데이터 대기</small></div></div><div class="rp-panel"><h3>4. 퍼널 전후 실험</h3><div id="rpIterations" class="rp-raw">저장된 Before/After 실험이 없습니다.</div></div><div class="rp-panel"><h3>5. 판매자 승인 실행</h3><div id="rpPublishing" class="rp-raw">실제 DB 기록을 조회합니다.</div></div><div class="rp-panel"><h3>6. 광고 퍼널 · 30일</h3><div id="rpAdMetrics" class="rp-raw">네이버 광고 API 조회 전</div><div id="rpGuardrailResult" class="rp-note">광고 중단은 자동 실행하지 않습니다.</div></div><div class="rp-panel"><h3>8. Sprint 실적</h3><div id="rpSprint" class="rp-raw">100건 목표 대비 잔여 94건 / 하루 평균 13.43건 필요</div></div></div>'+
'<div class="rp-panel"><h3>평가 항목별 증빙 영구 저장</h3><div class="rp-grid"><label>항목 선택<select id="rpKind">'+Object.entries(models).map(([k,v])=>'<option value="'+k+'">'+esc(v.name)+'</option>').join('')+'</select></label><label>출처<select id="rpSource"><option value="seller_provided">사용자 제공 (검증 전)</option><option value="smartstore_export">스마트스토어 내보내기</option><option value="coupang_export">쿠팡 내보내기</option><option value="naver_ads_export">네이버 광고 자료</option><option value="supplier_document">공급처 문서</option><option value="manual_platform_check">플랫폼 직접 조회</option></select></label><label>증빙 링크 (선택)<input id="rpEvidence" type="url" placeholder="https://..."></label></div><div id="rpForm" class="rp-form"></div><div class="rp-actions"><button id="rpPrefill">6건·172,200원 불러오기</button><button id="rpSave">서버에 증빙 저장</button><button id="rpExport">기록 JSON 다운로드</button><button id="rpWord">8개 평가항목 Word 초안 생성</button></div><div id="rpRecords" class="rp-pills"></div></div>'+
'<div class="rp-panel" style="margin-top:12px"><h3>6. 마진 · 손익분기 ROAS · 최대 CPC 계산</h3><div class="rp-form"><label>판매가<input id="rpPrice" type="number" value="30000"></label><label>상품 원가<input id="rpCogs" type="number"></label><label>실제 배송비<input id="rpShipping" type="number"></label><label>플랫폼 수수료<input id="rpFees" type="number"></label><label>포장·기타 가공비<input id="rpPack" type="number"></label><label>기타 변동비<input id="rpOther" type="number"></label><label>전환율 CVR(%)<input id="rpCvr" type="number" value="0.8"></label></div><button id="rpCalculate">손익분기 ROAS 계산</button><div id="rpEconomics" class="rp-note">확인된 원가·수수료를 모두 입력하세요. 빈값을 0으로 간주하지 않습니다.</div></div><div class="rp-note">이 화면의 저장/계산 기능은 평가용 증거 수집입니다. 실제 100건 달성, 실제 3–4회 실험과 3–5분 시연 영상은 운영 실적으로 입증해야 하며, 자동으로 평가 점수 100%가 되지는 않습니다.</div></div>';
root.insertAdjacentHTML('beforeend',css+html);
function say(v,fail=false){$('rpMessage').textContent=v;$('rpMessage').style.borderLeftColor=fail?'#ee8191':'#41debb';}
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
 for(const [k,v] of Object.entries({orders:6,revenue:172200,margin_pct:5,impressions:431983,clicks:620,conversions:5})){
  const e=$('rpForm').querySelector('[data-rp="'+k+'"]');if(e)e.value=v;
 }
 say('사용자가 제공한 KPI를 불러왔습니다. 실제 비용은 별도 확인 후 입력하세요.');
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
 {id:1,title:'KPI · 재무 성과',weight:20,checks:[['실적 KPI 기록',r=>has(r,'kpi',x=>x.item_key==='final'&&valid(x.payload,'orders','revenue'))],['Baseline 매출·주문',r=>has(r,'kpi',x=>x.item_key==='baseline'&&valid(x.payload,'orders','revenue'))],['취소/반품·원가 정산 근거',r=>has(r,'kpi',x=>x.item_key==='final'&&valid(x.payload,'cogs','shipping','platform_fees','ad_spend')&&!!x.evidence_url)],['순주문 목표 100건',r=>Number(r.kpi?.orders)>=100]]},
 {id:2,title:'Week 1~4 운영 기록',weight:15,checks:[['W1~W4 전체 기록',r=>(r.records?.weekly||[]).filter(x=>valid(x.payload,'cumulative_orders','cumulative_net_profit','milestone','bottleneck','pivot')).length>=4],['주간 실적 증빙 링크 4개',r=>(r.records?.weekly||[]).filter(x=>!!x.evidence_url&&valid(x.payload,'week')).length>=4]]},
 {id:3,title:'시장 발견·소싱',weight:10,checks:[['공급사·원가·배송 선정기준',r=>has(r,'sourcing',x=>valid(x.payload,'sku','supplier','unit_price','unit_cost','lead_days'))],['검색량·경쟁가 시점 및 근거',r=>has(r,'sourcing',x=>!!x.evidence_url&&valid(x.payload,'observed_date','keyword_volume','competitor_price','selection'))]]},
 {id:4,title:'퍼널 실험 3~4회',weight:20,checks:[['실제 Before/After 3회 기록',r=>(r.records?.iteration||[]).filter(x=>valid(x.payload,'before_period','after_period','action','before_exposure','before_clicks','before_conversions','after_exposure','after_clicks','after_conversions')).length>=3],['4회차 개선과 해석',r=>has(r,'iteration',x=>Number(x.payload.iteration)===4&&valid(x.payload,'takeaway'))],['실험 근거 3개 이상',r=>(r.records?.iteration||[]).filter(x=>!!x.evidence_url).length>=3]]},
 {id:5,title:'AI Agent · 승인 자동화',weight:15,checks:[['실제 승인 대기 → 외부 실행 성공 기록',r=>Number(r.publishing?.succeeded)>0],['외부 매체 게시 ID 및 근거',r=>has(r,'agent_run',x=>x.payload.outcome==='SUCCEEDED'&&valid(x.payload,'external_id','draft_id')&&!!x.evidence_url)],['AI 생성·사용 결과 추적',r=>has(r,'agent_run',x=>valid(x.payload,'channel','task','run_date'))]]},
 {id:6,title:'광고·AI 비용 최적화',weight:10,checks:[['원가·광고비 반영한 이익',r=>has(r,'kpi',x=>x.item_key==='final'&&valid(x.payload,'cogs','shipping','platform_fees','ad_spend'))],['토큰·실지출·절감 시간',r=>has(r,'token_cost',x=>valid(x.payload,'input_tokens','output_tokens','llm_cost_krw','api_cost_krw','hours_saved'))],['실제 광고 최적화 전후 근거',r=>has(r,'iteration',x=>!!x.evidence_url&&valid(x.payload,'before_clicks','after_clicks','before_conversions','after_conversions'))]]},
 {id:7,title:'재현성·시연 제출',weight:10,checks:[['서버 보고서 기록 생성',r=>Object.values(r.record_counts||{}).reduce((a,b)=>a+b,0)>0],['운영·검증 문제해결 기록',r=>has(r,'operations',x=>valid(x.payload,'symptom','root_cause','resolution'))],['3–5분 시연 영상 URL',r=>has(r,'other',x=>x.item_key==='walkthrough'&&!!x.evidence_url)],['서버 실행 성공 기록',r=>Number(r.publishing?.succeeded)>0]]}
];
function valid(p,...fields){return fields.every(k=>p&&Object.prototype.hasOwnProperty.call(p,k)&&p[k]!==null&&p[k]!==undefined&&String(p[k]).trim()!=='');}
function has(r,kind,fn){return (r.records?.[kind]||[]).some(fn);}
function renderRubric(r){
 const target=$('rpRubricRows'), totals=$('rpRubricTotals'), status=$('rpRubricStatus');
 if(!target||!totals||!status)return;
 let evidencePoints=0,complete=0,totalChecks=0;
 const html=rubric.map(q=>{
   let passed=0;const checks=q.checks.map(([label,fn])=>{const ok=!!fn(r);if(ok)passed++;return {label,ok};});
   const points=q.weight*passed/checks.length;evidencePoints+=points;complete+=passed;totalChecks+=checks.length;
   const pc=Math.round(passed/checks.length*100);
   return '<div class="rp-row" style="align-items:flex-start"><div style="flex:1"><b>'+q.id+'. '+esc(q.title)+'</b><div style="height:7px;background:#263a56;border-radius:9px;overflow:hidden;margin-top:7px"><div style="height:100%;background:#32c9a7;width:'+pc+'%"></div></div><div style="font-size:10px;color:#b7c8db;margin:5px 0">'+checks.map(x=>(x.ok?'✓ ':'○ ')+esc(x.label)).join(' · ')+'</div></div><strong>'+points.toFixed(1)+' / '+q.weight+'점 상당</strong></div>';
 }).join('');
 target.innerHTML=html;
 totals.innerHTML='<div><small>증빙 체크 충족</small><b>'+complete+' / '+totalChecks+'</b></div><div><small>배점 가중 증빙 커버리지</small><b>'+evidencePoints.toFixed(1)+' / 100</b></div><div><small>판매 목표 달성률</small><b>'+pct(r.kpi?.orders??6,100)+'</b></div>';
 status.textContent='서버 기록 기준 · 교수 평가점수 아님';
}
function render(){
 const d=state.summary;if(!d)return;
 renderRubric(d);
 const k=d.kpi;
 if(k){
  $('rpKpi').innerHTML='<div>순주문<b>'+fmt(k.orders)+'/100</b></div><div>매출<b>'+krs(k.revenue)+'</b></div><div>순이익<b>'+krs(k.net_profit)+'</b></div>';
  $('rpKpiSource').textContent='저장된 서버 기록 · '+(k.profit_calculation==='margin_rate_estimate'?'5% 마진 가정 추정':'개별 원가 차감식')+' · 원장 검증 전';
 }else $('rpKpiSource').textContent='서버에 KPI 기록 없음 · 제공 실적 기본값 표시';
 const records=d.records||{};
 const weeks=records.weekly||[],order=Array.from({length:4},(_,i)=>weeks.find(x=>Number(x.payload.week)===i+1));
 const max=Math.max(1,...order.map(x=>Number(x?.payload.cumulative_orders)||0));
 $('rpWeeks').innerHTML=order.map((x,i)=>'<div class="rp-w"><span>'+fmt(x?.payload.cumulative_orders)+'</span><i style="height:'+Math.max(3,(Number(x?.payload.cumulative_orders)||0)/max*70)+'px"></i><span>W'+(i+1)+'</span></div>').join('');
 const iterations=records.iteration||[];
 $('rpIterations').innerHTML=iterations.length?iterations.sort((a,b)=>Number(a.payload.iteration)-Number(b.payload.iteration)).map(x=>'<div class="rp-row"><span>실험 '+esc(x.payload.iteration)+' · '+esc(x.payload.action||'실행 항목 미기록').slice(0,25)+'</span><b>CVR '+pct(x.payload.before_conversions,x.payload.before_clicks)+' → '+pct(x.payload.after_conversions,x.payload.after_clicks)+'</b></div>').join(''):'전후 개선 로그 없음. 실제 측정값을 기록해 주세요.';
 const p=d.publishing||{};
 $('rpPublishing').innerHTML=[['승인 대기','pending'],['게시 성공','succeeded'],['실행 실패','failed'],['반려','rejected']].map(([label,key])=>'<div class="rp-row"><span>'+label+'</span><b>'+fmt(p[key]||0)+'건</b></div>').join('');
 const sprint=records.sprint||[],done=sprint.reduce((sum,x)=>sum+(Number(x.payload.actual_orders)||0),0),planned=sprint.reduce((sum,x)=>sum+(Number(x.payload.planned_orders)||0),0),remaining=Math.max(0,100-(Number(d.kpi?.orders)||6));
 $('rpSprint').innerHTML='<div style="display:flex;flex-wrap:wrap;gap:9px;align-items:center"><b>잔여 '+fmt(remaining)+'건</b><span>7일 목표 '+fmt(planned)+'건</span><span>기록된 실적 '+fmt(done)+'건</span></div><small>필요 일평균 '+(remaining/7).toFixed(2)+'건 · 판매 원장 검증 전</small>';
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
})();