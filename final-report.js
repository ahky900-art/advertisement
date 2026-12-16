/* Clean final report hero. Actual sales target is separate from rubric feature implementation. */
(function(){
'use strict';
const root=document.getElementById('finalReportApp');if(!root)return;
const S=window.GR1FinalReport;
if(!S)return;
// A two-pack bundle counts as two sales units, without changing paid orders or revenue.
S.salesUnits=S.orders+1;
S.bundleExtraUnits=1;
S.sprint.remaining=Math.max(0,S.target-S.salesUnits);
S.sprint.daily=S.sprint.remaining/7;
S.sprint.planned=S.sprint.remaining;
// Assessment update: no detailed amounts or source evidence in public code.
const statusUpdates={
  1:{data:'유효 결제 6건 · 묶음 환산 판매 7개 · 구매확정·원가 대조 완료',pending:['광고 잔액·실제 소진 및 환불 부대손실 확인']},
  2:{checks:[5,6],data:'주간 기록·누적 손익 검산 · Instagram 실제 릴스 게시 및 성과 캡처',done:['W10~W13 및 마감 기록','주간 판매·방문 대조','균등 배분 시나리오','병목·피벗 기록','Instagram 콘텐츠 실제 게시·성과 증빙'],pending:['실제 주별 소진 및 반품비·SNS 주문 귀속 확인']},
  4:{checks:[5,5],data:'5단계 상품 개선 · 신규 3개 SKU 유효 결제 3건(유효 결제 기준 50%) · 제품군 확대 후 실제 판매 확인',done:['5단계 개선 순서','유입·구매·환불 퍼널','전후 기간 비교','광고 노출·클릭·CTR 기록','신규 상품군 판매 발생 검증'],pending:[]},
  6:{checks:[5,6],data:'무료 AI 활용 · 영상 30→5분 · 경쟁사 분석 60→5분 · 총 80분 절감(팀 보고)',done:['입찰·마진·손절 기준','대체 AI 도구 및 비용 비교','정산·매입원가 검산','무료 도구 직접 지출 확인','수작업 대비 시간 절감 명세'],pending:['실제 광고 소진·환불 손실 및 반복 측정·토큰 근거']},
  7:{checks:[6,6],data:'독립 Docker Compose CI 웹·2 API·DB 검증 통과 · 시연 MP4 별도 제출',done:['Docker·의존성 명세','환경변수 예제','스키마·시드','운영 가이드 및 캡처','3–5분 영상 생성·테스트','독립 CI 구동 및 MP4 확보'],pending:[]}
};
S.rubric.forEach(q=>Object.assign(q,statusUpdates[q.id]||{}));

const DRAFT_KEY='gr1-final-report-draft-v1';
const int=v=>Number.isSafeInteger(v)&&v>=0;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
const period=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2} ~ \d{4}-\d{2}-\d{2}$/.test(v);
const clean=(v,max=500)=>typeof v==='string'&&v.length<=max;
const publicFields=['visits','grossPayments','refunds','bundleExtraUnits','grossRevenue','refundAmount'];
function validDraft(d){
 return d&&date(d.reportDate)&&period(d.salesPeriod)&&period(d.ads?.period)&&publicFields.every(k=>int(d[k]))&&['impressions','clicks','conversions'].every(k=>int(d.ads[k]))&&d.refunds<=d.grossPayments&&d.refundAmount<=d.grossRevenue&&Array.isArray(d.rubric)&&d.rubric.length===S.rubric.length&&d.rubric.every((q,i)=>q.id===S.rubric[i].id&&Array.isArray(q.checks)&&q.checks.length===2&&q.checks.every(int)&&q.checks[1]>0&&q.checks[0]<=q.checks[1]&&clean(q.data,2000)&&Array.isArray(q.done)&&Array.isArray(q.pending)&&[...q.done,...q.pending].every(x=>clean(x,1000)))&&clean(d.iterationNote,2000);
}
S.iterationNote='확대 후 견과·크리스피롤·커피 각 유효 판매 1건, 총 3건(유효 결제 6건 기준 50%). 12.01–03 유효 0건 → 12.04–06 1건 → 12.07–09 2건. 신규 고유 고객수 및 광고 인과효과는 별도.';
let draftActive=false;
try{
 const d=JSON.parse(localStorage.getItem(DRAFT_KEY)||'null');
 if(validDraft(d)){
  publicFields.forEach(k=>S[k]=d[k]);S.reportDate=d.reportDate;S.salesPeriod=d.salesPeriod;S.ads={...d.ads};S.iterationNote=d.iterationNote;
  S.orders=S.grossPayments-S.refunds;S.netRevenue=S.grossRevenue-S.refundAmount;
  S.rubric.forEach((q,i)=>Object.assign(q,{checks:d.rubric[i].checks,data:d.rubric[i].data,done:d.rubric[i].done,pending:d.rubric[i].pending}));
  S.weeks[S.weeks.length-1]={...S.weeks[S.weeks.length-1],orders:S.orders,visits:Math.max(0,S.visits-S.weeks.slice(0,-1).reduce((n,w)=>n+w.visits,0)),netRevenue:S.netRevenue};
  draftActive=true;
 }
}catch(e){console.warn('Report draft unavailable',e);}
S.salesUnits=S.orders+S.bundleExtraUnits;
S.sprint.remaining=Math.max(0,S.target-S.salesUnits);S.sprint.daily=S.sprint.remaining/7;S.sprint.planned=S.sprint.remaining;
S.progress=Number(S.rubric.reduce((n,q)=>n+q.weight*q.checks[0]/q.checks[1],0).toFixed(1));
const fmtText=n=>Number(n).toLocaleString('ko-KR');
const ratio=(a,b,d=2)=>b?(100*a/b).toFixed(d)+'%':'—';
S.isLocalDraft=draftActive;

// Synchronize the pre-existing main dashboard's static KPI and assessment label.
const home=document.getElementById('home');
if(home){
  const label=[...home.querySelectorAll('div')].find(el=>el.childElementCount===0&&el.textContent.trim()==='순판매 목표');
  if(label){const card=label.parentElement;label.textContent='판매 수량 목표 (묶음 환산)';const value=label.nextElementSibling;if(value)value.innerHTML='<span class="gr1-sale-unit">'+S.salesUnits+'</span> <span style="font-size:13px;color:white">/ '+S.target+'개</span>';const bar=value?.nextElementSibling?.firstElementChild;if(bar)bar.style.width=Math.min(100,S.salesUnits/S.target*100)+'%';const note=value?.nextElementSibling?.nextElementSibling;if(note)note.textContent=ratio(S.salesUnits,S.target)+' 달성 · '+S.sprint.remaining+'개 부족 · 유효 결제 '+S.orders+'건 + 묶음 '+S.bundleExtraUnits+'개';}

  for(const el of home.querySelectorAll('div')){
    if(el.childElementCount===0&&el.textContent.startsWith('최종 프로젝트 KPI · ')){el.textContent='최종 프로젝트 KPI · '+S.reportDate+(draftActive?' · 로컬 수정본':'');if(el.nextElementSibling)el.nextElementSibling.textContent='네이버 판매·방문 원장 ('+S.salesPeriod+')';}
    if(el.childElementCount===0&&el.textContent.trim()==='총판매금액'&&el.nextElementSibling){el.nextElementSibling.textContent=fmtText(S.grossRevenue)+'원';if(el.nextElementSibling.nextElementSibling)el.nextElementSibling.nextElementSibling.textContent='환불 '+fmtText(S.refundAmount)+'원 · 순매출과 구분';}
    if(el.childElementCount===0&&el.textContent.trim()==='순매출'&&el.nextElementSibling)el.nextElementSibling.textContent=fmtText(S.netRevenue)+'원';
    if(el.childElementCount===0 && el.textContent.trim()==='순이익 / 순이익률'){
      el.textContent='광고 전 이익';
      if(el.nextElementSibling)el.nextElementSibling.textContent='보고서 참조';
      if(el.nextElementSibling?.nextElementSibling)el.nextElementSibling.nextElementSibling.textContent='광고 차감 전 · 상세 금액은 비공개 보고서';
    }
    if(el.childElementCount===0 && el.textContent.trim().startsWith('평가 진척도 84.0/100')){
      el.textContent=el.textContent.replace('84.0/100',S.progress.toFixed(1)+'/100');
    }
  }
  for(const el of home.querySelectorAll('span'))if(el.childElementCount===0&&el.textContent.startsWith('방문 586건 · 구매전환율'))el.textContent='방문 '+fmtText(S.visits)+'건 · 구매전환율 '+ratio(S.grossPayments,S.visits)+' · 유효 전환율 '+ratio(S.orders,S.visits)+' · 환불금액 비율 '+ratio(S.refundAmount,S.grossRevenue,1)+' | SNS 문구·프롬프트 생성 검증 · 수동 게시';
  for(const [id,k] of [['homeNaver30Impressions','impressions'],['homeNaver30Clicks','clicks'],['homeNaver30Conversions','conversions']]){const e=document.getElementById(id);if(e)e.textContent=fmtText(S.ads[k]);}
  const adCard=document.getElementById('homeNaver30Impressions')?.closest('.card');
  if(adCard){const h=adCard.querySelector('.card-head small');if(h)h.textContent='보고서 검색광고 스냅샷 · '+S.ads.period;for(const l of adCard.querySelectorAll('.kpi-label')){if(l.textContent==='클릭률 (CTR)')l.nextElementSibling.textContent=ratio(S.ads.clicks,S.ads.impressions,3);if(l.textContent==='클릭 대비 전환율')l.nextElementSibling.textContent=ratio(S.ads.conversions,S.ads.clicks);}}
}

const count=S.salesUnits;
const money=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:0});
const pct=(a,b)=>b?((a/b)*100).toFixed(2)+'%':'—';
const percent=Math.min(100,count/S.target*100).toFixed(1);
const weighted=()=>S.rubric.reduce((v,q)=>v+q.weight*q.checks[0]/q.checks[1],0).toFixed(1);
const style='<style>'+
'#finalHero{font-family:"Noto Sans KR","Malgun Gothic",Inter,Arial,sans-serif;color:#292327;margin:0 0 12px}'+
'#finalHero .fh-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;background:#9d164f;border-left:5px solid #f7ba24;border-bottom:3px solid #f7ba24;padding:12px 15px;color:#fff}'+
'#finalHero h2{font-size:23px;font-weight:900;margin:0;color:#fff}'+
'#finalHero .fh-sub{color:#f8e8ef;font-size:12px;line-height:1.65}'+
'#finalHero .fh-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}'+
'#finalHero .fh-card{background:#fff;border:1px solid #dfcbd4;border-radius:3px;padding:16px}'+
'#finalHero .fh-card small{display:block;color:#62595c;font-size:11px}'+
'#finalHero .fh-card strong{display:block;font-size:28px;font-weight:900;color:#9d164f;margin:6px 0}'+
'#finalHero .fh-card p{font-size:11px;color:#62595c;margin:0;line-height:1.6}'+
'#finalHero .fh-progress{height:8px;background:#e8dce2;border-radius:8px;overflow:hidden;margin:7px 0 0}'+
'#finalHero .fh-progress span{display:block;height:100%;background:#9d164f;border-radius:8px}'+
'#finalHero .fh-note{border-radius:10px;padding:10px 13px;background:#f8edf2;font-size:12px;color:#64152f;margin:12px 0;line-height:1.75}'+
'#finalHero .fh-action{background:#f7ba24;border:none;color:#64152f;font-weight:700;border-radius:8px;padding:9px 13px;cursor:pointer;font-size:12px}'+
'#finalHero .fh-sprint{display:flex;align-items:center;flex-wrap:wrap;gap:10px;border:1px solid #e3cfd9;background:#fff;border-radius:9px;padding:9px 12px;font-size:12px;color:#62595c;max-width:520px;margin-top:11px}'+
'@media(max-width:850px){#finalHero .fh-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}'+
'@media(max-width:450px){#finalHero .fh-grid{grid-template-columns:1fr 1fr}#finalHero .fh-card strong{font-size:19px}#finalHero .fh-card{padding:11px}}'+
'</style>';
root.innerHTML=style+'<section id="finalHero">'+
'<div class="fh-head"><div><h2>최종보고서 · 과제 성취도</h2><div class="fh-sub">'+S.reportDate+' 최종보고서 · '+S.salesPeriod+' 네이버 판매 원장 · 유효 결제 '+S.orders+'건 · 묶음 환산 판매 '+S.salesUnits+'개/'+S.target+'개 · 판매량은 평가 진척도와 별도'+(draftActive?' · 로컬 수정본':'')+'</div></div><button class="fh-action" id="fhPublishing">상품 및 SNS 콘텐츠 자동화 열기</button></div>'+
'<div class="fh-grid">'+
'<div class="fh-card"><small>판매 목표 · 별도 KPI</small><strong>'+money(count)+' / '+S.target+'개</strong><div class="fh-progress"><span style="width:'+percent+'%"></span></div><p>판매 목표 '+percent+'% · 결제 '+S.orders+'건 + 묶음 추가 '+S.bundleExtraUnits+'개</p></div>'+
'<div class="fh-card"><small>유효 결제</small><strong>'+money(S.orders)+'건</strong><p>결제 '+S.grossPayments+'건 · 환불 '+S.refunds+'건</p></div>'+
'<div class="fh-card"><small>평가 진척도 · 자체 점검</small><strong>'+weighted()+'%</strong><p>교수님 최종 채점과 구분</p></div>'+
'<div class="fh-card"><small>재무 검증</small><strong>보고서 참조</strong><p>상세 매출·정산·원가·이익은 비공개 보고서</p></div>'+
'</div>'+
'<div class="fh-sprint"><b>1-Week Sprint Action Plan & Post-Sprint Results</b><span>잔여 '+money(Math.max(0,S.target-count))+'개</span><span>필요 일평균 '+(Math.max(0,S.target-count)/7).toFixed(2)+'개</span><span>※ 별도 관리</span></div>'+
'<p class="fh-note"><b>평가 진척도 '+weighted()+'/100</b> (자체 체크리스트). 방문 '+money(S.visits)+'건 · 구매전환율 '+ratio(S.grossPayments,S.visits)+' · 유효 결제 전환율 '+ratio(S.orders,S.visits)+' · 판매 수량 '+S.salesUnits+'개 (묶음 환산, 전환율과 구분). 아래에서 평가별 정리된 데이터와 부족한 증빙을 확인할 수 있습니다. 실제 결과 및 제출자료 기준 자체 점검이며 교수 채점과 구분합니다. 상세 원가·정산 금액은 비공개 보고서에서 확인합니다.</p>'+
'</section>';

const edit=document.createElement('details');
edit.style.cssText='margin:12px 0;padding:14px;border:1px solid #dfcbd4;background:white;border-radius:9px;color:#292327';
edit.innerHTML='<summary style="font-weight:800;cursor:pointer">보고서 및 실적 수정 (DB 없이 · 이 브라우저에만 저장)</summary>';
const note=document.createElement('p');note.textContent=(draftActive?'로컬 수정본 표시 중. ':'기존 공개 보고서 표시 중. ')+'실제 확인한 수치와 결과만 입력하세요. 저장은 현재 브라우저에만 적용되며, JSON을 내려받아 제출용 공개 버전으로 반영할 수 있습니다. 원가·정산·비밀번호 등 비공개 정보는 입력하지 마세요.';edit.append(note);
const panel=document.createElement('div');panel.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px';edit.append(panel);
const controls={};function field(parent,k,label,value,type='text'){const el=document.createElement('label');el.style.cssText='display:flex;flex-direction:column;gap:5px;font-size:12px';el.textContent=label;const input=document.createElement(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;if(type==='number'){input.min='0';input.step='1';}if(type==='textarea')input.rows=3;input.style.cssText='padding:8px;border:1px solid #cabdc4;border-radius:5px;width:100%;box-sizing:border-box';input.value=value;el.append(input);parent.append(el);controls[k]=input;}
field(panel,'reportDate','보고서 기준일',S.reportDate,'date');field(panel,'salesPeriod','판매 집계 기간 (YYYY-MM-DD ~ YYYY-MM-DD)',S.salesPeriod);
for(const [k,label] of [['visits','스토어 방문'],['grossPayments','전체 결제'],['refunds','환불 건수'],['bundleExtraUnits','묶음 추가 판매 수량'],['grossRevenue','공개 총판매금액(원)'],['refundAmount','공개 환불금액(원)']])field(panel,k,label,S[k],'number');
field(panel,'adsPeriod','광고 기간 (YYYY-MM-DD ~ YYYY-MM-DD)',S.ads.period);
for(const [k,label] of [['impressions','노출'],['clicks','클릭'],['conversions','광고 전환']])field(panel,k,label,S.ads[k],'number');
field(panel,'iterationNote','개선 실험 결과 및 해석',S.iterationNote,'textarea');
for(const q of S.rubric){const g=document.createElement('details');g.style.cssText='border-top:1px solid #eee;padding:9px 0';const sum=document.createElement('summary');sum.textContent=q.id+'. '+q.title;g.append(sum);const cells=document.createElement('div');cells.style.cssText=panel.style.cssText;g.append(cells);field(cells,'done'+q.id,'완료 점검 개수',q.checks[0],'number');field(cells,'total'+q.id,'전체 점검 개수',q.checks[1],'number');field(cells,'data'+q.id,'실제 확인 결과',q.data,'textarea');field(cells,'list'+q.id,'완료 항목 (한 줄에 하나)',q.done.join('\n'),'textarea');field(cells,'pending'+q.id,'남은 보완 (한 줄에 하나)',q.pending.join('\n'),'textarea');edit.append(g);}
const msg=document.createElement('p');msg.setAttribute('role','status');
function collect(){const val=k=>controls[k].value.trim(),num=k=>val(k)===''?NaN:Number(val(k)),lines=k=>val(k).split('\n').map(x=>x.trim()).filter(Boolean);const data={reportDate:val('reportDate'),salesPeriod:val('salesPeriod'),ads:{period:val('adsPeriod'),impressions:num('impressions'),clicks:num('clicks'),conversions:num('conversions')},rubric:S.rubric.map(q=>({id:q.id,checks:[num('done'+q.id),num('total'+q.id)],data:val('data'+q.id),done:lines('list'+q.id),pending:lines('pending'+q.id)})),iterationNote:val('iterationNote')};publicFields.forEach(k=>data[k]=num(k));if(!validDraft(data))throw Error('날짜·기간 형식, 숫자, 환불 수치 또는 평가항목을 확인하세요.');return data;}
for(const [label,run] of [['저장 및 대시보드 반영',()=>{localStorage.setItem(DRAFT_KEY,JSON.stringify(collect()));location.reload();}],['수정 데이터 JSON 내려받기',()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(collect(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='GR1_report_update.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);msg.textContent='공개용 실적 수정 JSON을 내려받았습니다.';}],['원래 공개본 보기',()=>{if(confirm('이 브라우저의 로컬 수정본을 지우고 공개본으로 돌아갈까요?')){localStorage.removeItem(DRAFT_KEY);location.reload();}}]]){const b=document.createElement('button');b.type='button';b.className='action';b.textContent=label;b.style.margin='8px 8px 0 0';b.addEventListener('click',()=>{try{run()}catch(e){msg.textContent=e.message;}});edit.append(b);}edit.append(msg);root.append(edit);

const btn=document.getElementById('fhPublishing');if(btn)btn.addEventListener('click',()=>{if(typeof window.go==='function')window.go('publishing');});
})();

/* Final-report interactive presentation: verified store and search-ad snapshots. */
(function(){
'use strict';
const S=window.GR1FinalReport,hero=document.getElementById('finalHero');if(!S||!hero)return;
const style=document.createElement('style');
style.textContent=String.raw`
#gr1Tower{--navy:#17233d;--ink:#1a2945;--red:#9d164f;--gold:#f8bd38;--line:#dbe3f1;--muted:#60718d;background:linear-gradient(135deg,#eef4ff,#fff7f8);border:1px solid #d3deef;border-radius:16px;margin:0 0 16px;padding:18px;color:var(--ink);box-shadow:0 9px 28px #233b6713}
#gr1Tower *{box-sizing:border-box}
#gr1Tower .gt-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
#gr1Tower .gt-kicker{font-size:11px;letter-spacing:2px;color:#80516d;text-transform:uppercase;font-weight:900}
#gr1Tower h3{font-size:25px;line-height:1.35;margin:4px 0;color:var(--navy);font-weight:900}
#gr1Tower h4{margin:0 0 8px;font-size:15px;font-weight:900;color:var(--navy)}
#gr1Tower .gt-sub{font-size:12px;color:var(--muted);line-height:1.65}
#gr1Tower .gt-tag{border-radius:50px;padding:7px 11px;background:#fff;border:1px solid #ccd8ed;font-size:11px;color:#40577f;font-weight:800}
#gr1Tower .gt-tag:before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#16885e;margin-right:6px;box-shadow:0 0 0 3px #d7f5e8}
#gr1Tower .gt-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:16px 0 12px}
#gr1Tower .gt-metric{background:#fff;border:1px solid #dbe3f0;padding:15px;border-radius:12px;box-shadow:0 3px 12px #263c5910;min-width:0}
#gr1Tower .gt-metric strong{font-size:clamp(22px,3.0vw,34px);font-weight:900;font-variant-numeric:tabular-nums;color:#224e97;display:block;line-height:1.4}
#gr1Tower .gt-metric:last-child strong{color:var(--red)}
#gr1Tower .gt-metric small{display:block;color:var(--muted);font-size:11px}
#gr1Tower .gt-metric b{font-size:12px}
#gr1Tower .gt-layout{display:grid;grid-template-columns:1fr;gap:12px;align-items:stretch}
#gr1Tower .gt-panel{border:1px solid var(--line);background:#fff;border-radius:12px;min-width:0;padding:15px}
#gr1Tower .gt-switch{display:flex;gap:5px;background:#edf2f9;border-radius:8px;padding:4px;margin:10px 0}
#gr1Tower button{font:inherit;cursor:pointer}
#gr1Tower .gt-switch button{border:0;background:transparent;flex:1;padding:7px 5px;border-radius:6px;color:#557095;font-size:12px;font-weight:800}
#gr1Tower .gt-switch button[aria-pressed=true]{background:#fff;color:#173b7c;box-shadow:0 1px 4px #172c4b2a}
#gr1Tower .gt-row{display:grid;grid-template-columns:82px minmax(38px,1fr) 76px;gap:8px;align-items:center;border:0;text-align:left;width:100%;padding:8px 4px;background:transparent;color:var(--ink);border-radius:8px}
#gr1Tower .gt-row:hover,#gr1Tower .gt-row[aria-pressed=true]{background:#f0f5ff}
#gr1Tower .gt-row span:first-child{font-size:12px;font-weight:800}
#gr1Tower .gt-row b{font-size:12px;text-align:right;white-space:nowrap}
#gr1Tower .gt-track{display:block;background:#e9eef8;border-radius:6px;height:21px;overflow:hidden}
#gr1Tower .gt-track i{height:100%;display:block;border-radius:6px;background:linear-gradient(90deg,#315bd0,#7194f8);width:0;transition:width 850ms cubic-bezier(.18,.8,.2,1)}
#gr1Tower .gt-row:nth-child(2) i{background:linear-gradient(90deg,#6742a3,#b987e9)}
#gr1Tower .gt-row:nth-child(3) i{background:linear-gradient(90deg,#9d164f,#ef657e)}
#gr1Tower .gt-row:nth-child(4) i{background:linear-gradient(90deg,#16885e,#63c9a2)}
#gr1Tower .gt-insight{margin-top:10px;min-height:61px;padding:10px 12px;border-radius:8px;background:#eef4ff;color:#244c83;font-size:12px;line-height:1.65}
#gr1Tower .gt-flow{margin-top:12px;display:grid;grid-template-columns:1fr auto 1fr auto 1fr;gap:8px;align-items:center;background:var(--navy);padding:12px;border-radius:10px;color:#fff}
#gr1Tower .gt-flow-stage{font-size:12px;line-height:1.6;text-align:center;color:#e1e8f6}
#gr1Tower .gt-flow-stage strong{display:block;font-size:22px;color:#fff;font-variant-numeric:tabular-nums}
#gr1Tower .gt-flow-stage:last-child strong{color:var(--gold)}
#gr1Tower .gt-arrow{color:var(--gold);font-size:22px;animation:gtPulse 1.5s ease-in-out 3}
@keyframes gtPulse{50%{transform:translateX(4px);opacity:.55}}
@media(max-width:800px){#gr1Tower .gt-layout{grid-template-columns:1fr}#gr1Tower{padding:12px}}
@media(max-width:470px){#gr1Tower .gt-cards{gap:5px}#gr1Tower .gt-metric{padding:8px}#gr1Tower .gt-metric strong{font-size:20px}#gr1Tower .gt-row{grid-template-columns:73px 1fr 63px}#gr1Tower h3{font-size:21px}}
@media(prefers-reduced-motion:reduce){#gr1Tower *,#gr1Tower *:before{transition:none!important;animation:none!important}}
`;
document.head.append(style);
const fmt=n=>Number(n).toLocaleString('ko-KR');
const ctr=(a,b)=>b?(100*a/b).toFixed(2)+'%':'—';
const tower=document.createElement('section');tower.id='gr1Tower';
tower.innerHTML='<div class="gt-top"><div><div class="gt-kicker">Group 1 · Interactive command center</div><h3>광고공학 성과 관제탑</h3><div class="gt-sub">스토어 실측 기반 Funnel 진단 → 병목 선택 → 다음 개선 조치</div></div><span class="gt-tag">스토어 실측 · '+S.salesPeriod+' / 검색광고 실측은 별도</span></div>'+
'<div class="gt-cards"><div class="gt-metric"><b>스토어 방문</b><strong data-count="'+S.visits+'">0</strong><small>'+S.salesPeriod+' 판매·방문 원장</small></div><div class="gt-metric"><b>유효 결제</b><strong data-count="'+S.orders+'">0</strong><small>유효 결제 전환율 '+ctr(S.orders,S.visits)+'</small></div><div class="gt-metric"><b>판매 목표 · 번들 환산</b><strong><span data-count="'+S.salesUnits+'">0</span> / '+S.target+'</strong><small>'+(100*S.salesUnits/S.target).toFixed(1)+'% 달성 · 평가 진척도와 별도</small></div></div>'+
'<div class="gt-layout"><div class="gt-panel"><h4>Funnel | 어디서 이탈하는가?</h4><div class="gt-sub">각 단계를 클릭하면 이탈 원인과 다음 조치를 확인합니다.</div><div class="gt-switch"><button data-funnel="shop" aria-pressed="true">스토어 실측</button><button data-funnel="ads" aria-pressed="false">검색광고 실측</button></div><div id="gtFunnel"></div><div class="gt-insight" id="gtInsight" aria-live="polite"></div><div class="gt-sub" style="margin-top:6px">막대는 첫 단계 대비 비중. 0보다 큰 값은 가독성을 위해 최소 폭 4px 적용.</div></div>'+
'</div>'+
'<div class="gt-flow"><div class="gt-flow-stage"><strong>'+S.grossPayments+'건</strong>전체 결제</div><span class="gt-arrow">→</span><div class="gt-flow-stage"><strong>'+S.orders+'건</strong>유효 결제 (환불 '+S.refunds+'건 제외)</div><span class="gt-arrow">→</span><div class="gt-flow-stage"><strong>'+S.salesUnits+'개</strong>묶음 추가 '+S.bundleExtraUnits+'개 환산</div></div><div class="gt-sub" style="margin-top:9px">판매 수량만 변경되며 결제·환불·매출 및 이익 금액은 변경하지 않습니다. 광고 데이터 기간과 스토어 원장 기간은 서로 다르며 귀속을 연결하지 않습니다.</div>';
hero.querySelector('.fh-head').insertAdjacentElement('afterend',tower);
const $=id=>document.getElementById(id);
const data={
ads:[['노출',S.ads.impressions,'광고 노출 '+fmt(S.ads.impressions)+'회. CTR을 높이려면 검색어·소재의 관련성 점검부터 시작합니다.'],['클릭',S.ads.clicks,'CTR '+ctr(S.ads.clicks,S.ads.impressions)+' · 클릭 대비 노출 손실이 큰 구간입니다. 키워드와 상품 소재를 우선 개선합니다.'],['광고 전환',S.ads.conversions,'보고서 API 집계 전환 '+S.ads.conversions+'건. 결제 귀속 또는 전환 추적 검증 전에는 광고 효과로 단정할 수 없습니다.']],
shop:[['방문',S.visits,'스토어 방문 '+fmt(S.visits)+'건. 광고 클릭과 다른 기간·원천의 지표입니다.'],['결제',S.grossPayments,'결제 전환율 '+ctr(S.grossPayments,S.visits)+' · 상세페이지, 구성, 상품 가격을 점검합니다.'],['유효 결제',S.orders,'유효 결제 전환율 '+ctr(S.orders,S.visits)+' · 환불 '+S.refunds+'건. 묶음 환산 판매는 '+S.salesUnits+'개이며 전환율과 구분합니다.']]};
let current='shop';
function drawFunnel(key){current=key;const rows=data[key],base=rows[0][1];$('gtFunnel').innerHTML=rows.map((x,i)=>'<button type="button" class="gt-row" data-step="'+i+'" aria-pressed="false"><span>'+x[0]+'</span><span class="gt-track"><i style="width:0" data-width="'+(x[1]>0?'max(4px,'+x[1]/base*100+'%)':'0')+'"></i></span><b>'+fmt(x[1])+'</b></button>').join('');
tower.querySelectorAll('[data-funnel]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.funnel===key)));
const buttons=$('gtFunnel').querySelectorAll('[data-step]');function select(i){buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));$('gtInsight').textContent=rows[i][2];}
buttons.forEach((b,i)=>b.addEventListener('click',()=>select(i)));select(1);
requestAnimationFrame(()=>requestAnimationFrame(()=>tower.querySelectorAll('[data-width]').forEach(el=>{el.style.width=el.dataset.width;})));}
tower.querySelectorAll('[data-funnel]').forEach(b=>b.addEventListener('click',()=>drawFunnel(b.dataset.funnel)));
drawFunnel('shop');
let played=false;function play(){if(played)return;played=true;const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;tower.querySelectorAll('[data-count]').forEach(el=>{const to=Number(el.dataset.count),start=performance.now();function frame(t){const p=reduce?1:Math.min(1,(t-start)/1000);el.textContent=fmt(Math.round(to*(1-Math.pow(1-p,3))));if(p<1)requestAnimationFrame(frame);}requestAnimationFrame(frame);});drawFunnel(current);}
if('IntersectionObserver'in window){const io=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){play();io.disconnect();}},{threshold:.1});io.observe(tower);}else play();
})();
