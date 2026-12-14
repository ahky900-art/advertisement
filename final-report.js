/* Clean final report hero. Actual sales target is separate from rubric feature implementation. */
(function(){
'use strict';
const root=document.getElementById('finalReportApp');if(!root)return;
const S=window.GR1FinalReport;
if(!S)return;
const count=S.orders,revenue=S.grossRevenue,margin=S.margin;
const money=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:0});
const pct=(a,b)=>b?((a/b)*100).toFixed(2)+'%':'—';
const percent=Math.min(100,count);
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
'<div class="fh-head"><div><h2>최종보고서 · 과제 성취도</h2><div class="fh-sub">12.14 최종보고서 · 11.14–12.13 네이버 판매 원장 · 순결제 6건/100건 · 판매량은 평가 진척도와 별도</div></div><button class="fh-action" id="fhPublishing">상품 및 SNS 콘텐츠 자동화 열기</button></div>'+
'<div class="fh-grid">'+
'<div class="fh-card"><small>판매 목표 · 별도 KPI</small><strong>'+money(count)+' / 100건</strong><div class="fh-progress"><span style="width:'+percent+'%"></span></div><p>판매 목표 '+percent+'% · 평가 진척도에는 미포함</p></div>'+
'<div class="fh-card"><small>총판매금액</small><strong>'+money(revenue)+'원</strong><p>결제 8건 · 환불 2건 / 37,000원</p></div>'+
'<div class="fh-card"><small>순매출</small><strong>'+money(S.netRevenue)+'원</strong><p>환불금액 차감 · 순이익과 구분</p></div>'+
'<div class="fh-card"><small>순이익 / 순이익률</small><strong>미확정</strong><p>구매확정 정산·원가 검증 완료 · 최종 광고비 확인 필요</p></div>'+
'</div>'+
'<div class="fh-sprint"><b>7-Day Sprint</b><span>잔여 '+money(Math.max(0,100-count))+'건</span><span>필요 일평균 '+(Math.max(0,100-count)/7).toFixed(2)+'건</span><span>※ 별도 관리</span></div>'+
'<p class="fh-note"><b>평가 진척도 '+weighted()+'/100</b> (자체 체크리스트). 방문 586건 · 구매전환율 1.37% · 유효 전환율 1.02%. 아래에서 평가별 정리된 데이터와 부족한 증빙을 확인할 수 있습니다. 실제 결과 및 제출자료 기준 자체 점검이며 교수 채점과 구분합니다. 상세 원가·정산 금액은 비공개 보고서에서 확인합니다.</p>'+
'</section>';
const btn=document.getElementById('fhPublishing');if(btn)btn.addEventListener('click',()=>{if(typeof window.go==='function')window.go('publishing');});
})();
