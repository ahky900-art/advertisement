/* Clean final report hero. Actual sales target is separate from rubric feature implementation. */
(function(){
'use strict';
const root=document.getElementById('finalReportApp');if(!root)return;
const S=window.GR1FinalReport;
if(!S)return;
// Assessment update: no detailed amounts or source evidence in public code.
const statusUpdates={
  1:{data:'구매확정·원가 대조 완료 · 광고 전 이익 확인',pending:['광고 잔액·실제 소진 및 환불 부대손실 확인']},
  2:{checks:[5,6],data:'주간 기록·누적 손익 검산 · Instagram 실제 릴스 게시 및 성과 캡처',done:['W10~W13 및 마감 기록','주간 판매·방문 대조','균등 배분 시나리오','병목·피벗 기록','Instagram 콘텐츠 실제 게시·성과 증빙'],pending:['실제 주별 소진 및 반품비·SNS 주문 귀속 확인']},
  4:{checks:[5,5],data:'5단계 상품 개선 · 신규 3개 SKU 유효 결제 3건(전체 50%) · 제품군 확대 후 실제 판매 확인',done:['5단계 개선 순서','유입·구매·환불 퍼널','전후 기간 비교','광고 노출·클릭·CTR 기록','신규 상품군 판매 발생 검증'],pending:[]},
  6:{checks:[5,6],data:'무료 AI 활용 · 영상 30→5분 · 경쟁사 분석 60→5분 · 총 80분 절감(팀 보고)',done:['입찰·마진·손절 기준','대체 AI 도구 및 비용 비교','정산·매입원가 검산','무료 도구 직접 지출 확인','수작업 대비 시간 절감 명세'],pending:['실제 광고 소진·환불 손실 및 반복 측정·토큰 근거']},
  7:{checks:[6,6],data:'독립 Docker Compose CI 웹·2 API·DB 검증 통과 · 시연 MP4 별도 제출',done:['Docker·의존성 명세','환경변수 예제','스키마·시드','운영 가이드 및 캡처','3–5분 영상 생성·테스트','독립 CI 구동 및 MP4 확보'],pending:[]}
};
S.rubric.forEach(q=>Object.assign(q,statusUpdates[q.id]||{}));
S.progress=91.8;
// Synchronize the pre-existing main dashboard's static KPI and assessment label.
const home=document.getElementById('home');
if(home){
  for(const el of home.querySelectorAll('div')){
    if(el.childElementCount===0 && el.textContent.trim()==='순이익 / 순이익률'){
      el.textContent='광고 전 이익';
      if(el.nextElementSibling)el.nextElementSibling.textContent='보고서 참조';
      if(el.nextElementSibling?.nextElementSibling)el.nextElementSibling.nextElementSibling.textContent='광고 차감 전 · 상세 금액은 비공개 보고서';
    }
    if(el.childElementCount===0 && el.textContent.trim().startsWith('평가 진척도 84.0/100')){
      el.textContent=el.textContent.replace('84.0/100','91.8/100');
    }
  }
}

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
'<div class="fh-card"><small>총판매금액</small><strong>'+money(revenue)+'원</strong><p>결제 8건 · 환불 2건</p></div>'+
'<div class="fh-card"><small>순매출</small><strong>'+money(S.netRevenue)+'원</strong><p>환불금액 차감 · 순이익과 구분</p></div>'+
'<div class="fh-card"><small>광고 전 이익</small><strong>보고서 참조</strong><p>광고 차감 전 · 상세 금액은 비공개 보고서</p></div>'+
'</div>'+
'<div class="fh-sprint"><b>1-Week Sprint Action Plan & Post-Sprint Results</b><span>잔여 '+money(Math.max(0,100-count))+'건</span><span>필요 일평균 '+(Math.max(0,100-count)/7).toFixed(2)+'건</span><span>※ 별도 관리</span></div>'+
'<p class="fh-note"><b>평가 진척도 '+weighted()+'/100</b> (자체 체크리스트). 방문 586건 · 구매전환율 1.37% · 유효 전환율 1.02%. 아래에서 평가별 정리된 데이터와 부족한 증빙을 확인할 수 있습니다. 실제 결과 및 제출자료 기준 자체 점검이며 교수 채점과 구분합니다. 상세 원가·정산 금액은 비공개 보고서에서 확인합니다.</p>'+
'</section>';
const btn=document.getElementById('fhPublishing');if(btn)btn.addEventListener('click',()=>{if(typeof window.go==='function')window.go('publishing');});
})();
