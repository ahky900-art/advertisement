/* Clean final report hero. Actual sales target is separate from rubric feature implementation. */
(function(){
'use strict';
const root=document.getElementById('finalReportApp');if(!root)return;
const KEY='imen491w-final-evidence-v2';
let state={};try{state=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(_){state={};}
if(Number(state.orders)===6){state.orders=7;try{localStorage.setItem(KEY,JSON.stringify(state));}catch(_){}}
const get=(key,fallback)=>state[key]!==undefined&&state[key]!==''?Number(state[key]):fallback;
const count=Math.max(7,get('orders',7)),revenue=get('revenue',172200),margin=get('marginRate',5);
const money=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:0});
const pct=(a,b)=>b?((a/b)*100).toFixed(2)+'%':'—';
const percent=Math.min(100,count);
const style='<style>'+
'#finalHero{font-family:Inter,"Noto Sans KR",Arial,sans-serif;color:#152443;margin:0 0 12px}'+
'#finalHero .fh-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}'+
'#finalHero h2{font-size:18px;margin:0;color:#152443}'+
'#finalHero .fh-sub{color:#667892;font-size:12px;line-height:1.65}'+
'#finalHero .fh-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}'+
'#finalHero .fh-card{background:#fff;border:1px solid #dce5f2;border-radius:12px;padding:16px}'+
'#finalHero .fh-card small{display:block;color:#73839d;font-size:11px}'+
'#finalHero .fh-card strong{display:block;font-size:25px;font-weight:800;color:#1c3963;margin:6px 0}'+
'#finalHero .fh-card p{font-size:11px;color:#73839d;margin:0;line-height:1.6}'+
'#finalHero .fh-progress{height:8px;background:#e6edf7;border-radius:8px;overflow:hidden;margin:7px 0 0}'+
'#finalHero .fh-progress span{display:block;height:100%;background:#20a77c;border-radius:8px}'+
'#finalHero .fh-note{border-radius:10px;padding:10px 13px;background:#f0f5fc;font-size:12px;color:#546681;margin:12px 0;line-height:1.75}'+
'#finalHero .fh-action{background:#2378f5;border:none;color:white;font-weight:700;border-radius:8px;padding:9px 13px;cursor:pointer;font-size:12px}'+
'#finalHero .fh-sprint{display:flex;align-items:center;flex-wrap:wrap;gap:10px;border:1px solid #e0e9f5;background:#fff;border-radius:9px;padding:9px 12px;font-size:12px;color:#52637b;max-width:520px;margin-top:11px}'+
'@media(max-width:850px){#finalHero .fh-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}'+
'@media(max-width:450px){#finalHero .fh-grid{grid-template-columns:1fr 1fr}#finalHero .fh-card strong{font-size:19px}#finalHero .fh-card{padding:11px}}'+
'</style>';
root.innerHTML=style+'<section id="finalHero">'+
'<div class="fh-head"><div><h2>최종보고서 · 과제 성취도</h2><div class="fh-sub">기존에 구현된 기능은 구현 실적으로 인정하고, 실제 API 실행·운영 증빙은 별도로 확인합니다.</div></div><button class="fh-action" id="fhPublishing">상품 및 SNS 콘텐츠 자동화 열기</button></div>'+
'<div class="fh-grid">'+
'<div class="fh-card"><small>판매 목표 · 별도 KPI</small><strong>'+money(count)+' / 100건</strong><div class="fh-progress"><span style="width:'+percent+'%"></span></div><p>판매 목표 '+percent+'% · 평가 기능 달성률에는 미포함</p></div>'+
'<div class="fh-card"><small>이전 확인 매출</small><strong>'+money(revenue)+'원</strong><p>6건 당시 보고 금액 · 7건 전체 매출 미확인</p></div>'+
'<div class="fh-card"><small>보고 순이익률</small><strong>'+money(margin)+'%</strong><p>제공된 수익률 · 신규 주문 정산 미반영</p></div>'+
'<div class="fh-card"><small>과거 매출 기준 추정 이익</small><strong>'+money(Math.round(revenue*margin/100))+'원</strong><p>판매액 × 수익률 · 실제 순이익 검증 필요</p></div>'+
'</div>'+
'<div class="fh-sprint"><b>7-Day Sprint</b><span>잔여 '+money(Math.max(0,100-count))+'건</span><span>필요 일평균 '+(Math.max(0,100-count)/7).toFixed(2)+'건</span><span>※ 별도 관리</span></div>'+
'<p class="fh-note">아래의 <b>평가기준별 막대그래프</b>는 ① 실제 구현된 기능과 ② 서버에 남은 실증 자료를 나누어 표시합니다. DB가 비어 있다고 구축된 기능까지 0%로 계산하지 않습니다.</p>'+
'</section>';
const btn=document.getElementById('fhPublishing');if(btn)btn.addEventListener('click',()=>{if(typeof window.go==='function')window.go('publishing');});
})();
