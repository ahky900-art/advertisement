/* IMEN491W visual report dashboard – evidence-driven. No fabricated API completions. */
(function(){
'use strict';
var root=document.getElementById('finalReportApp');
if(!root)return;
var KEY='imen491w-final-evidence-v2',data={};
try{data=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){data={};}
var source={orders:6,target:100,revenue:172200,marginRate:5,impressions:431983,clicks:620,conversions:5,reportDate:'2026-12-13'};
var defaults={orders:6,revenue:172200,marginRate:5,impressions:431983,clicks:620,conversions:5};
function available(k){return data[k]!==undefined&&String(data[k]).trim()!=='';}
function number(k){return available(k)?Number(data[k]):defaults[k];}
function nice(v){return Number.isFinite(v)?Math.round(v).toLocaleString('ko-KR'):'—';}
function percent(v,d){return d>0?((v/d)*100).toFixed(2)+'%':'—';}
function safe(v){return String(v===undefined||v===null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function store(){try{localStorage.setItem(KEY,JSON.stringify(data));}catch(e){reportError('이 브라우저는 저장이 제한됩니다. JSON으로 내보내 주세요.');}}
function reportError(message){var p=root.querySelector('#exNotice');if(p)p.textContent=message;}
function badge(t,c){return '<span class="ex-tag '+(c||'')+'">'+safe(t)+'</span>';}
var css='<style>'+
'.ex-dashboard{--exink:#e8f2ff;--exsub:#96aaca;--exborder:rgba(155,188,242,.17);--excard:#18233f;--excard2:#202e50;--excyan:#1cdeec;--expurple:#aa91ff;--exgreen:#38e2b0;--exgold:#ffca76;--exred:#ff778b;color:var(--exink);background:linear-gradient(146deg,#10182d,#182443 63%,#101a35);padding:20px;border-radius:15px;font-family:Inter,"Noto Sans KR",Arial,sans-serif;box-shadow:0 14px 32px rgba(13,30,58,.2);font-size:13px}'+
'.ex-dashboard *{box-sizing:border-box}.ex-dashboard h2,.ex-dashboard h3,.ex-dashboard p{margin:0}.ex-dashboard .ex-muted{color:var(--exsub)}.ex-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:15px}.ex-top h2{font-size:20px}.ex-top p{font-size:12px;margin-top:6px}.ex-tag{font-size:10px;border-radius:16px;padding:5px 8px;background:#31426b;color:#c3d4f7;border:1px solid rgba(150,200,246,.2);white-space:nowrap}.ex-tag.ok{color:#77efd0;border-color:#317e6c;background:#183e40}.ex-tag.warn{color:#ffe0a1;border-color:#8c6637;background:#443727}.ex-tag.danger{color:#ffadbd;border-color:#97516a;background:#4b2c43}'+
'.ex-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:11px}.ex-kpi{background:linear-gradient(135deg,#26345a,#1b2848);border:1px solid var(--exborder);padding:15px 13px;border-radius:12px;min-height:115px}.ex-kpi small{display:block;color:var(--exsub);font-size:11px;margin-bottom:10px}.ex-kpi strong{font-size:28px;letter-spacing:-1px;display:block;font-weight:800;line-height:1.25}.ex-kpi .ex-suffix{font-size:14px;margin-left:4px;letter-spacing:0}.ex-kpi p{color:var(--exsub);font-size:11px;line-height:1.6;margin-top:7px}.ex-kpi em{font-style:normal;color:var(--exgreen)}'+
'.ex-meter{width:100%;height:9px;overflow:hidden;background:#10172c;border-radius:7px;margin-top:12px}.ex-fill{height:100%;background:linear-gradient(90deg,#28bdda,#34e2ba);border-radius:7px;transition:width .25s}'+
'.ex-split{display:grid;grid-template-columns:1.6fr 1fr;gap:12px;margin:12px 0}.ex-panel{border:1px solid var(--exborder);background:var(--excard);border-radius:12px;padding:15px;min-width:0}.ex-panel h3{font-size:14px;color:#e6f2ff;margin-bottom:10px}.ex-panel .ex-mini{font-size:11px;color:var(--exsub);line-height:1.7}.ex-row{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:9px 0}.ex-line{height:7px;background:#101b32;border-radius:10px;overflow:hidden;margin-top:6px}.ex-line>i{display:block;height:100%;background:#1bdbec;max-width:100%;border-radius:10px}.ex-line>i.purple{background:#a98dff}.ex-line>i.green{background:#32deb3}.ex-chart-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:7px;align-items:end;height:135px;padding:10px 0 0}.ex-day{display:flex;flex-direction:column;justify-content:end;align-items:center;gap:6px;height:100%}.ex-day i{display:block;width:70%;max-width:34px;border-radius:6px 6px 0 0;background:linear-gradient(0deg,#157cbb,#23dcdd)}.ex-day span{font-size:10px;color:var(--exsub)}.ex-day b{font-size:10px;color:var(--exink)}'+
'.ex-eval{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px;margin:12px 0}.ex-check{background:var(--excard);border:1px solid var(--exborder);padding:14px;border-radius:11px;min-width:0}.ex-check .ex-row{margin:0 0 9px}.ex-check strong{font-size:12px}.ex-check p{font-size:12px;line-height:1.65;color:var(--exsub);margin-bottom:10px}.ex-check .ex-footer{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.ex-check button,.ex-btn{background:#284e88;color:white;border:1px solid #4169a3;border-radius:7px;padding:8px 10px;font-size:11px;cursor:pointer;font-weight:700}.ex-check button:hover,.ex-btn:hover{background:#3066ad}.ex-btn.ghost{background:#293854}.ex-check button[disabled]{opacity:.5;cursor:not-allowed}.ex-wide{grid-column:1/-1}.ex-flow{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin:10px 0}.ex-flow span{background:#263b5a;border:1px solid #3b5677;padding:11px 9px;border-radius:9px;min-width:100px;flex:1;text-align:center;color:#d6e6fa;font-size:11px}.ex-flow b{color:var(--excyan)}'+
'.ex-dashboard details{background:#1a2945;border:1px solid var(--exborder);border-radius:9px;margin-top:12px;padding:10px}.ex-dashboard summary{cursor:pointer;font-weight:700;color:#e2edff;padding:3px}.ex-editgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:11px;padding:12px 0 3px}.ex-dashboard label.ex-field{display:flex;flex-direction:column;gap:5px;font-size:11px;color:var(--exsub)}.ex-dashboard input,.ex-dashboard textarea,.ex-dashboard select{background:#fff;color:#20304b;border:1px solid #b8c7db;border-radius:6px;padding:8px;font-size:12px;width:100%}.ex-dashboard textarea{min-height:60px}.ex-note{font-size:11px;line-height:1.75;color:var(--exsub);margin-top:8px}.ex-links{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.ex-links a{color:#9fe7f0;font-size:11px}.ex-dashboard .ex-headline{margin:16px 0 9px;font-size:15px}.ex-timeline{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.ex-stage{flex:1;min-width:130px;background:#1c2c49;padding:10px;border:1px solid var(--exborder);border-radius:9px}.ex-stage b{display:block;font-size:11px;margin-bottom:5px}.ex-stage small{display:block;font-size:10px;color:var(--exsub);line-height:1.5}.ex-dashboard .ex-plain{color:#e9f1ff}.ex-dashboard a.ex-btn{display:inline-block;text-decoration:none;color:white}.ex-dashboard .ex-footertext{font-size:11px;color:#aac3df;line-height:1.7;margin-top:15px}'+
'@media(max-width:980px){.ex-kpis{grid-template-columns:repeat(2,1fr)}.ex-split{grid-template-columns:1fr}.ex-eval{grid-template-columns:1fr}}@media(max-width:520px){.ex-kpis{grid-template-columns:1fr 1fr}.ex-kpi strong{font-size:21px}.ex-dashboard{padding:12px}.ex-panel{padding:11px}}'+
'@media print{.ex-dashboard{background:white;color:#111;box-shadow:none}.ex-panel,.ex-kpi,.ex-check{background:white;color:#111;border:1px solid #888}.ex-dashboard .ex-muted,.ex-kpi p,.ex-check p{color:#555}.ex-kpi strong,.ex-check strong,.ex-panel h3{color:#111}.ex-btn,.ex-check button{display:none}.ex-dashboard details:not([open]){display:none}}'+
'</style>';
function val(v){return typeof v==='number'?nice(v):safe(v);}
function displayField(k){return available(k)?safe(data[k]):'증빙 필요';}
function input(k,label,type,placeholder){return '<label class="ex-field">'+safe(label)+(type==='textarea'?'<textarea data-ex="'+k+'" placeholder="'+safe(placeholder||'')+'"></textarea>':'<input data-ex="'+k+'" type="'+(type||'text')+'" placeholder="'+safe(placeholder||'')+'">')+'</label>';}
function details(title,inner){return '<details><summary>'+safe(title)+'</summary><div class="ex-editgrid">'+inner+'</div></details>';}
function kpiCard(title,value,suffix,comment,color){return '<div class="ex-kpi"><small>'+title+'</small><strong style="color:'+color+'">'+value+'<span class="ex-suffix">'+suffix+'</span></strong><p>'+comment+'</p></div>';}
function section(n,name,weight,status,desc,button,inner){return '<article class="ex-check"><div class="ex-row"><strong>'+n+'. '+name+'</strong>'+badge(weight)+'</div><p>'+desc+'</p><div class="ex-footer">'+badge(status,status.indexOf('작동')!==-1?'ok':status.indexOf('필요')!==-1?'warn':'')+'<button type="button" data-ex-action="'+button+'">'+(button==='publishing'?'자동화 바로가기':button==='ads'?'광고 데이터 확인':button==='products'?'상품 분석 보기':button==='agent'?'AI 에이전트 열기':button==='report'?'진행 현황 보기':'관련 내용 보기')+'</button></div>'+(inner||'')+'</article>';}
function render(){
var o=number('orders'),r=number('revenue'),m=number('marginRate'),im=number('impressions'),cl=number('clicks'),co=number('conversions');
var g=Math.max(0,100-o),profit=Math.round(r*m/100),aov=o>0?r/o:NaN;
var sprintTargets=[14,14,14,13,13,13,13];
var intro='<div class="ex-top"><div><h2>IMEN491W · Final Performance Dashboard</h2><p class="ex-muted">최종보고서 8개 평가 항목 / 2026.12.13 기준 · 사용자 제공 실적과 서비스 응답 구분</p></div>'+badge('사용자 제공 실적','ok')+badge('100건 목표 미달','warn')+'</div>';
var cards='<div class="ex-kpis">'+
kpiCard('NET ORDERS · 순주문',nice(o)+' / 100','건','목표 '+percent(o,100)+' 달성 · 잔여 '+nice(g)+'건','#48e4c3')+
kpiCard('GROSS SALES · 판매금액',nice(r),'원','평균 주문금액 '+nice(aov)+'원','#e9f3ff')+
kpiCard('PROFIT MARGIN · 제공 수익률',m+'%','','정산 전 제공된 순이익률','#ffcd83')+
kpiCard('ESTIMATED NET PROFIT',nice(profit),'원','판매액 × 5% · 비용 차감 확인 필요','#bfa2ff')+'</div>';
var warning='<div class="ex-note">판매금액 172,200원·6건·5%는 판매자가 제공한 수치입니다. 순이익 8,610원은 <b>수익률 5%를 적용한 추정값</b>이며 주문·원가·배송·광고비 원장과 대조한 검증 실적이 아닙니다.</div>';
var bars='<div class="ex-panel ex-sprint-compact" style="padding:9px 12px;max-width:520px;margin:10px 0"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between"><strong style="font-size:12px">7-Day Sprint</strong><span class="ex-mini">잔여 <b>'+nice(g)+'</b>건 · 목표 '+(g/7).toFixed(2)+'건/일</span><span class="ex-mini">'+sprintTargets.join(' · ')+'</span></div><div class="ex-meter" style="height:5px;margin:7px 0 0"><div class="ex-fill" style="width:'+Math.max(0,Math.min(100,o))+'%"></div></div></div>';
var funnel='<div class="ex-panel"><h3>광고 퍼널 · 관찰 지표</h3>'+
'<div class="ex-row"><span>노출수</span><b>'+nice(im)+'</b></div><div class="ex-line"><i style="width:100%"></i></div>'+
'<div class="ex-row"><span>클릭수</span><b>'+nice(cl)+' · CTR '+percent(cl,im)+'</b></div><div class="ex-line"><i class="purple" style="width:'+Math.min(100,cl/im*100*100)+'%"></i></div>'+
'<div class="ex-row"><span>광고 전환</span><b>'+nice(co)+' · 클릭→전환 '+percent(co,cl)+'</b></div><div class="ex-line"><i class="green" style="width:'+Math.min(100,co/cl*100*8)+'%"></i></div>'+
'<p class="ex-mini">431,983노출·620클릭·5전환은 이전에 제공한 30일 광고 관측값이며 최신 API 검증값이 아닙니다. 광고 전환 5건 ≠ 순주문 6건.</p></div>';
var live='<div class="ex-panel"><h3>서비스 연결 · 실시간 상태</h3>'+
'<div class="ex-row"><span>AI 상품 카피 / SNS 생성</span><span id="exAiStatus">'+badge('조회 중')+'</span></div>'+
'<div class="ex-row"><span>네이버 커머스 API</span><span id="exCommerceStatus">'+badge('조회 중')+'</span></div>'+
'<div class="ex-row"><span>Instagram Meta 게시</span><span id="exMetaStatus">'+badge('조회 중')+'</span></div>'+
'<div class="ex-row"><span>승인 DB / 실행 토큰</span><span id="exDbStatus">'+badge('조회 중')+'</span></div>'+
'<div class="ex-row"><span>오늘 SNS 생성량</span><span id="exQuotaStatus">'+badge('조회 중')+'</span></div>'+
'<div class="ex-note" id="exServiceNote">연결정보는 API 상태 확인을 의미하며, 실제 게시 성공 건수를 의미하지 않습니다.</div>'+
'<button class="ex-btn ghost" type="button" data-ex-action="reload">서비스 상태 새로고침</button></div>';
var runbook='<div class="ex-panel"><h3>실행 워크플로 · 실제 API 연동</h3><div class="ex-flow"><span>상품 설명·검증 사실</span><b>→</b><span>Gemini 콘텐츠 생성<br>(10개 단위)</span><b>→</b><span>캡션 선택 + 미디어 URL</span><b>→</b><span>판매자 승인 대기열</span><b>→</b><span>Meta Graph API 게시</span></div>'+
'<p class="ex-mini">게시 전 승인 필수. 상품 등록은 네이버 Commerce API 별도 승인 경로입니다. 실제 게시에는 Meta 비즈니스 권한·공개 HTTPS 파일·승인 토큰이 필요합니다.</p>'+
'<button class="ex-btn" type="button" data-ex-action="publishing">생성 · 게시 승인 화면 열기</button></div>';
var rubrics='<h3 class="ex-headline">최종보고서 평가 요소 · 구현/증빙 상태</h3><div class="ex-eval">'+
section(1,'Executive Summary / KPI','20%','대시보드 작동','6건 / 100건, 매출 172,200원, 추정 순이익 8,610원 및 퍼널 성과 자동 계산','report')+
section(2,'Weekly Progress','15%','증빙 필요','W13 콘텐츠 게시물 +3건·주문 +3건 보고 기록은 있으나 Week 1~4 순이익 원장·주간 보고서 검증은 필요','report',
details('Week 1–4 기록 보완',input('weeklyNotes','주간 실적 · 마일스톤 · 병목 · 피벗','textarea','실제 보고서에 근거한 내용만 입력')))+
section(3,'Market Discovery / Sourcing','10%','부분 작동','상품 분석 10미 30,000원·20미 44,000원·도시락 19,000원. 공급사·경쟁품 검색은 별도 API 상태 확인 필요','products')+
section(4,'Funnel / 3–4 Iterations','20%','증빙 필요','광고 CTR·CVR 자동 계산. 실제 변화 조치와 2–4일 전후 비교 3~4회 로그는 추가 기록 필요','ads',
details('실제 실험 로그',input('funnelLog','썸네일·키워드·쿠폰·상세페이지 개선 전/후 로그','textarea','실행일 / Before / After / Result / 외부 영향')))+
section(5,'AI Agent & Approval','15%','조건부 작동','AI 카피·SNS 묶음 생성은 API 구현. 생성→승인대기→Meta/SmartStore 게시 API 경로 연결. 실제 외부 실행은 환경설정·계정 승인 필요','publishing')+
section(6,'Ad / Token Economics','10%','계산 작동','마진이 확정되면 손익분기 ROAS·광고 상한 계산 가능. 5% 순이익률만으로는 광고 전 공헌이익 미확정','ads',
details('광고 전 원가 구조를 입력하면 BE ROAS 계산',input('grossMargin','광고 전 공헌이익률 (%)','number','원가·배송·수수료 반영')+input('marketingCvr','예상 구매전환율 (%)','number','광고전환/클릭')+'<div id="exRoasCalc" class="ex-note"></div>'))+
section(7,'Deployment & Reproducibility','10%','실행 검증 필요','Docker · env example · schema · seed · 운영 가이드·시연 계획 GitHub 구비, 타 환경 재현 및 실영상은 미검증','report',
'<div class="ex-links"><a href="https://github.com/ahky900-art/advertisement/blob/main/OPERATOR_GUIDE.md" target="_blank" rel="noopener">Operator guide</a><a href="https://github.com/ahky900-art/advertisement/blob/main/docker-compose.yml" target="_blank" rel="noopener">Docker</a><a href="https://github.com/ahky900-art/advertisement/blob/main/docs/WALKTHROUGH.md" target="_blank" rel="noopener">시연 가이드</a></div>')+
section(8,'7-Day Sprint · 조건부 필수','별도','목표 미달','100건 미달 시 7일 계획과 실적을 제출합니다. 위쪽의 작은 요약 패널에서 부족분을 확인하고 서버 증빙 기록으로 일별 실적을 관리하세요.','report')+
'</div>';
var evidence=details('사용자 제공 KPI 수정 · 출처 명시 (필요할 때만 펼치기)',[
input('orders','현재 순주문수','number','6'),input('revenue','실제 판매액 (원)','number','172200'),
input('marginRate','제공 순이익률 (%)','number','5'),input('impressions','30일 노출','number','431983'),
input('clicks','30일 클릭','number','620'),input('conversions','광고전환','number','5'),
input('evidenceUrl','주문/광고 증빙 링크 또는 설명','textarea','비공개 고객정보는 입력하지 마세요')
].join(''));
root.innerHTML=css+'<div class="ex-dashboard">'+intro+cards+warning+'<div class="ex-split">'+funnel+live+'</div><div class="ex-split">'+runbook+'<div class="ex-panel"><h3>정량 과제 성취도</h3><div class="ex-row"><span>판매 목표 (순주문)</span><b>'+percent(o,100)+'</b></div><div class="ex-row"><span>미달 순주문</span><b>'+nice(g)+'건</b></div><div class="ex-row"><span>검증 실적</span><span class="ex-tag warn">거래원장 검증 필요</span></div><p class="ex-mini">평가 기준은 배점 합계 100점이지만 성적은 자동 판정할 수 없습니다. 아래 증빙 진척률은 판매자 인증 후 DB 자료로 계산합니다.</p></div></div>'+bars+rubrics+evidence+
'<div class="ex-top" style="margin-top:16px"><div class="ex-links"><a href="https://ahky900-art.github.io/advertisement/agent.html" target="_blank" rel="noopener">AI 판매대행 에이전트</a><a href="https://github.com/ahky900-art/advertisement" target="_blank" rel="noopener">GitHub 코드 · 시연 근거</a></div><div><button type="button" class="ex-btn" id="exPrint">보고서 화면 인쇄</button> <button type="button" class="ex-btn ghost" id="exExport">증빙 JSON 백업</button></div></div>'+
'<div class="ex-footertext" id="exNotice">이 대시보드는 제공된 실적을 시각화하고 연결된 운영 기능으로 이동합니다. 실제 주문/발주/네이버 광고 변경은 연결된 원본 계정에서 검증 후 보고서에 기재해야 합니다. 10–15페이지 Word 최종보고서와 실제 시연 영상은 별도 제출물입니다.</div></div>';
root.querySelectorAll('[data-ex]').forEach(function(el){el.value=available(el.dataset.ex)?data[el.dataset.ex]:'';el.addEventListener('change',function(){data[el.dataset.ex]=el.value;store();render();loadLive();});});
root.querySelectorAll('[data-ex-action]').forEach(function(b){b.addEventListener('click',function(){var name=b.dataset.exAction;
if(name==='reload')return loadLive();
if(name==='agent')return window.open('agent.html','_blank','noopener');
if(name==='report')return root.querySelector('details')?.setAttribute('open','');
if(typeof go==='function')go(name);
else if(window.go)window.go(name);
});});
root.querySelector('#exPrint').addEventListener('click',function(){window.print();});
root.querySelector('#exExport').addEventListener('click',function(){var body=JSON.stringify({source:'User supplied sales KPI + manual evidence; not API verified',exportedAt:new Date().toISOString(),data:data,defaultValues:defaults},null,2);var url=URL.createObjectURL(new Blob([body],{type:'application/json'}));var a=document.createElement('a');a.href=url;a.download='IMEN491W_Sales_Evidence.json';a.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);});
var calc=root.querySelector('#exRoasCalc');
if(calc){var gm=Number(data.grossMargin),cvr=Number(data.marketingCvr);calc.textContent=Number.isFinite(gm)&&gm>0&&available('grossMargin')?'손익분기 ROAS = '+(100/gm).toFixed(2)+'배'+(available('marketingCvr')&&cvr>0?' · 예상 손익분기 CPC '+nice(aov*(gm/100)*(cvr/100))+'원':''):'광고 전 공헌이익률이 확인되어야 손익분기 ROAS를 계산할 수 있습니다.';}
}
async function loadLive(){
var ai=root.querySelector('#exAiStatus'),commerce=root.querySelector('#exCommerceStatus'),meta=root.querySelector('#exMetaStatus'),db=root.querySelector('#exDbStatus'),quota=root.querySelector('#exQuotaStatus'),note=root.querySelector('#exServiceNote');
if(!ai)return;
var api='https://guamegi-ai-sales-agent-api.onrender.com';
try{
var rsp=await fetch(api+'/agent/publishing/status',{cache:'no-store',signal:AbortSignal.timeout(18000)});
if(!rsp.ok)throw Error('HTTP '+rsp.status);
var d=await rsp.json();
ai.innerHTML=badge(d.ai_configured?'AI 설정 확인':'AI 설정 필요',d.ai_configured?'ok':'warn');
commerce.innerHTML=badge(d.naver_commerce_configured?'인증 설정 확인':'인증 설정 필요',d.naver_commerce_configured?'ok':'warn');
meta.innerHTML=badge(d.instagram_configured?'Meta 설정 확인':'Meta 설정 필요',d.instagram_configured?'ok':'warn');
db.innerHTML=badge(d.database_configured&&d.approval_token_configured?'DB + 토큰 설정 확인':'DB 또는 승인 토큰 필요',d.database_configured&&d.approval_token_configured?'ok':'warn');
note.textContent='서버 /agent/publishing/status 응답 기준 · 설정 확인은 게시 성공 검증이 아닙니다.';
}catch(e){['#exAiStatus','#exCommerceStatus','#exMetaStatus','#exDbStatus'].forEach(function(s){var el=root.querySelector(s);if(el)el.innerHTML=badge('조회 실패','warn');});note.textContent='백엔드 상태 조회 실패: '+e.message;}
try{
var qrs=await fetch(api+'/agent/publishing/content-quota',{cache:'no-store',signal:AbortSignal.timeout(18000)});
if(!qrs.ok)throw Error('HTTP '+qrs.status);
var q=await qrs.json();
quota.innerHTML=badge(q.database_configured?nice(q.generated_today)+' / '+nice(q.daily_limit)+'개':'DB 확인 필요',q.database_configured?'ok':'warn');
}catch(e){quota.innerHTML=badge('조회 실패','warn');}
}
render();loadLive();
})();