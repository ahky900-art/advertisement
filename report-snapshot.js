/* GR1 public assessment progress, no detailed cost or settlement data. */
window.GR1FinalReport = {
  "reportDate": "2026-12-14",
  "salesPeriod": "2026-11-14 ~ 2026-12-13",
  "baselineVisits": 266,
  "visits": 586,
  "grossPayments": 8,
  "refunds": 2,
  "orders": 6,
  "target": 100,
  "grossRevenue": 172200,
  "refundAmount": 37000,
  "netRevenue": 135200,
  "profit": null,
  "margin": null,
  "ads": {
    "period": "2026-11-15 ~ 2026-12-14",
    "impressions": 101132,
    "clicks": 93,
    "conversions": 0
  },
  "weeks": [
    {
      "label": "W10",
      "orders": 2,
      "visits": 50,
      "netRevenue": 59000
    },
    {
      "label": "W11",
      "orders": 2,
      "visits": 12,
      "netRevenue": 59000
    },
    {
      "label": "W12",
      "orders": 2,
      "visits": 350,
      "netRevenue": 59000
    },
    {
      "label": "W13",
      "orders": 5,
      "visits": 96,
      "netRevenue": 130200
    },
    {
      "label": "마감",
      "orders": 6,
      "visits": 78,
      "netRevenue": 135200
    }
  ],
  "iterations": [
    "프라이팬·공구 → 캠핑의자",
    "캠핑의자 → 과메기",
    "도매 목록 → 공급사 직접 접촉",
    "야채세트 → 도시락·진공포장",
    "과메기 → 스낵·커피 확대"
  ],
  "rubric": [
    {
      "id": 1,
      "title": "KPI · 재무 성과",
      "weight": 20,
      "data": "구매확정 6건(5개 SKU) · 수수료 차감 정산·구매원가 대조 완료",
      "done": [
        "이전·이번 30일 비교",
        "결제·환불 및 순매출 대조",
        "CTR·CVR 산정",
        "구매확정 수수료·원가 대조"
      ],
      "pending": [
        "동기간 광고비·환불 손실 및 최종 순이익·ROAS"
      ],
      "checks": [
        4,
        5
      ]
    },
    {
      "id": 2,
      "title": "4주 운영 기록",
      "weight": 15,
      "data": "W10~W13 및 마감 2→2→2→5→6건 · 주차별 매입원가 검산 완료",
      "done": [
        "4주 보고서 통합",
        "주차별 방문·누적 주문·순매출",
        "병목과 다음 전략 연결",
        "주차별 구매확정 원가·정산 차익"
      ],
      "pending": [
        "주별 실제 광고비·미회수 반품비"
      ],
      "checks": [
        4,
        5
      ]
    },
    {
      "id": 3,
      "title": "시장 발견·소싱",
      "weight": 10,
      "data": "6건 구매원가 검증 · 공급사 협의 및 구매증빙 확보",
      "done": [
        "상품 선정 기준",
        "검색량·경쟁가격 근거",
        "공급사 협의 및 판매가",
        "6건 원가 증빙 및 택포 조건 확인(10미)"
      ],
      "pending": [],
      "checks": [
        4,
        4
      ]
    },
    {
      "id": 4,
      "title": "Funnel 개선 실험",
      "weight": 20,
      "data": "5단계 변경일 추정 · 동일 일수 광고지수 비교 및 해석 한계 정리",
      "done": [
        "5단계 개선 순서",
        "유입·구매·환불 퍼널",
        "전후 기간 비교",
        "일별 API 광고 노출·클릭·CTR 변화량 대조"
      ],
      "pending": [
        "10월 일별 동기간 자료 및 광고 주문 귀속 검증"
      ],
      "checks": [
        4,
        5
      ]
    },
    {
      "id": 5,
      "title": "AI Agent·승인 자동화",
      "weight": 15,
      "data": "문구·프롬프트 10개 자동 생성 검증 · 판매자 수동 게시 방식",
      "done": [
        "시스템 구조",
        "판매자 승인·손실 통제",
        "실시간 생성 10개 및 캡션 전달 녹화",
        "업무 범위: 문구·프롬프트 생성 자동, 실제 게시 수동"
      ],
      "pending": [],
      "checks": [
        4,
        4
      ]
    },
    {
      "id": 6,
      "title": "광고·AI 비용 최적화",
      "weight": 10,
      "data": "무료 제공 AI 활용 · 비용 회피 효과 및 정산·매입원가 분석",
      "done": [
        "입찰·마진·손절 기준",
        "대체 AI 도구 및 비용 비교",
        "실제 6건 정산·매입원가 검산",
        "무료 도구 직접 지출 0원 확인(판매자 진술)"
      ],
      "pending": [
        "동기간 실제 광고비 및 환불 손실",
        "수작업 대비 시간 측정·비용 명세"
      ],
      "checks": [
        4,
        6
      ]
    },
    {
      "id": 7,
      "title": "재현성·시연 제출",
      "weight": 10,
      "data": "GitHub 구성·가이드·샘플 SQL · 테스트 6/6 · 3분 9초 녹화",
      "done": [
        "Docker·의존성 명세",
        "환경변수 예제",
        "스키마·시드",
        "운영 가이드 및 캡처",
        "3–5분 영상 생성·테스트"
      ],
      "pending": [
        "독립 Docker 구동 및 평가자용 영상 공유 URL"
      ],
      "checks": [
        5,
        6
      ]
    }
  ],
  "sprint": {
    "remaining": 94,
    "daily": 13.4285714286,
    "period": "2026-12-15 ~ 2026-12-21",
    "planned": 94
  },
  "method": "기존 묶음 점검을 세분화한 실제 자료 기반 단일 평가 진척도. 구매확정·원가 검증, 광고 비교, 문구 생성 및 수동 게시 방식 반영. 교수 채점과 별도. 상세 원가와 정산 결과는 비공개 보고서에서 확인.",
  "progress": 84.0,
  "updatedAt": "2026-12-14 15:25 KST"
};
