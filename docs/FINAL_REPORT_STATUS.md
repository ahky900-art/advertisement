# GR1 Final Report — 2026-12-14

기존 묶음 점검을 세분화한 실제 자료 기반 단일 평가 진척도. 구매확정·원가 검증, 광고 비교, 문구 생성 및 수동 게시 방식 반영. 교수 채점과 별도. 상세 원가와 정산 결과는 비공개 보고서에서 확인.

- 평가 진척도 91.3/100
- 6건 구매확정 및 원가 검증 완료. 상세 정산과 구매원가는 비공개 보고서에만 수록.
- 상품/SNS 문구와 이미지 프롬프트 생성, 판매자 수동 게시 방식.
- Funnel 변경일 추정 및 전후 지표 비교 완료, 10월 일별 자료 및 광고 귀속 확인 보완 필요.

| 평가 항목 | 진척도 | 확인된 결과 | 남은 확인 |
|---|---:|---|---|
|Executive Summary & KPI Scorecard|80% (4/5)|구매확정 6건(5개 SKU) · 수수료 차감 정산·구매원가 대조 완료|광고 잔액·실제 소진 및 환불 부대손실 확인|
|Weekly Progress Timeline (1-Month Synthesis)|80% (4/5)|W10~W13 및 마감 2→2→2→5→6건 · 5개 구간 균등 예산 배분 완료|실제 주별 소진 및 미회수 반품비 확인|
|Market Discovery & Product Selection|100% (4/4)|6건 구매원가 검증 · 공급사 협의 및 구매증빙 확보|완료 (정의된 범위)|
|Funnel Diagnosis & Before-After Optimization Log|100% (5/5)|5단계 개선 · 신규 3개 SKU 유효 주문 3건(전체 50%)|완료(상품 확대·판매 기준); 신규 고객수, 광고 귀속·인과효과 별도 검증|
|AI Agent Architecture & Automation|100% (4/4)|문구·프롬프트 10개 자동 생성 검증 · 판매자 수동 게시 방식|완료 (정의된 범위)|
|Ad Optimization & AI Token Economics|83% (5/6)|영상 30→5분 · 경쟁사 분석 60→5분 · 총 80분 절감(팀 보고)|실제 광고 소진·환불 손실 및 반복 측정·토큰 근거|
|Reproducibility & Deployment Package (Option A & B)|100% (6/6)|독립 Docker Compose CI 웹·2 API·DB 검증 통과 · 시연 MP4 별도 제출|정의된 재현 범위 완료; 평가자 공유 권한 별도|

## Funnel Diagnosis & Before-After Optimization Log

1. 프라이팬·공구 → 캠핑의자
2. 캠핑의자 → 과메기
3. 도매 목록 → 공급사 직접 접촉
4. 야채세트 → 도시락·진공포장
5. 과메기 → 스낵·커피 확대

## 1-Week Sprint Action Plan & Post-Sprint Results

판매 목표와 별도로 관리: 잔여 94건, 7일 기준 하루 평균 13.43건 필요.

## Deployment verification

Independent Compose smoke and regression checks passed: https://github.com/ahky900-art/advertisement/actions/runs/49232382754. No external seller keys required for smoke test. Actual posting remains manual.

Funnel 평가 기준은 상품군 확대 이후 유효 판매 발생으로 정의했다. 신규 고객의 고유 인원 및 광고 귀속·인과효과는 확인하지 않았으며 교수 채점과 별도다.
