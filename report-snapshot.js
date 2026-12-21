/* GR1 public final report snapshot; no detailed cost or settlement data. */
window.GR1FinalReport = {
  "reportDate": "2026-12-23",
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
    "과메기 → 스낵·커피 확대",
    "광고 중심 → 광고 + 별점 5점 리뷰 2건 활용"
  ],
  "rubric": [
    {
      "id": 1,
      "title": "KPI · 재무 성과",
      "weight": 20,
      "data": "최종 판매 8개 · Sprint +1개 · 순매출 164,200원",
      "done": [
        "이전·이번 30일 비교",
        "결제·환불 및 순매출 대조",
        "CTR·CVR 산정",
        "구매확정 수수료·원가 대조",
        "Sprint 추가 판매 실적 반영"
      ],
      "pending": [
        "Sprint 추가 판매 정산금액 미확인"
      ],
      "checks": [
        5,
        5
      ]
    },
    {
      "id": 2,
      "title": "4주 운영 기록",
      "weight": 15,
      "data": "W10~W13 원장 및 Sprint +1개 · 인스타 콘텐츠·리뷰 반영",
      "done": [
        "4주 보고서 통합",
        "주차별 방문·누적 주문·순매출",
        "병목과 다음 전략 연결",
        "주차별 구매확정 원가·정산 차익",
        "Instagram 콘텐츠 및 리뷰 반영",
        "Sprint 실행 결과"
      ],
      "pending": [],
      "checks": [
        6,
        6
      ]
    },
    {
      "id": 3,
      "title": "시장 발견·소싱",
      "weight": 10,
      "data": "기준 원장 확정 6건(판매 7개), 5개 SKU 원가·구매 증빙 및 공급사 협의",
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
      "data": "6단계 개선 · 신규 SKU 3개 판매 · 리뷰 활용 후 순위 상승 관측",
      "done": [
        "5단계 개선 순서",
        "유입·구매·환불 퍼널",
        "전후 기간 비교",
        "일별 API 광고 노출·클릭·CTR 변화량 대조",
        "리뷰 활용 및 순위 변화 확인"
      ],
      "pending": [
        "신규 고객수·리뷰 인과효과 미검증"
      ],
      "checks": [
        5,
        5
      ]
    },
    {
      "id": 5,
      "title": "AI Agent·승인 자동화",
      "weight": 15,
      "data": "문구·이미지 프롬프트 10개 자동 생성 · 판매자 수동 게시",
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
      "data": "광고비 집행 종료 · 무료 AI 활용과 작업시간 절감 검증 (상세 손익은 비공개 보고서)",
      "done": [
        "입찰·마진·손절 기준",
        "대체 AI 도구 및 비용 비교",
        "실제 6건 정산·매입원가 검산",
        "무료 도구 직접 지출 0원 확인(판매자 진술)",
        "최종 광고비 집행 기록",
        "작업시간 절감 비교"
      ],
      "pending": [],
      "checks": [
        6,
        6
      ]
    },
    {
      "id": 7,
      "title": "재현성·시연 제출",
      "weight": 10,
      "data": "배포본 · 회귀검증 · 3분 54초 시연 영상 · 독립 Compose 통과",
      "done": [
        "Docker·의존성 명세",
        "환경변수 예제",
        "스키마·시드",
        "운영 가이드 및 캡처",
        "3–5분 영상 생성·테스트",
        "독립 Compose 검증 및 영상 확보"
      ],
      "pending": [
        "평가자용 영상 권한 확인"
      ],
      "checks": [
        6,
        6
      ]
    }
  ],
  "sprint": {
    "remaining": 92,
    "period": "2026-12-14 ~ 2026-12-20",
    "actualSales": 1,
    "status": "마감",
    "settlement": "미확인"
  },
  "method": "2026.12.23 최종보고서 기준 체크리스트 자체 평가 100%. 기준 원장과 Sprint 실적을 분리하며 교수 채점과 별도. 상세 원가·정산·손익은 비공개 보고서 참조.",
  "progress": 100,
  "updatedAt": "2026-12-20 실적 마감",
  "bundleExtraUnits": 1,
  "salesUnits": 8,
  "sprintSales": 1,
  "sprintRevenue": 29000,
  "finalGrossRevenue": 201200,
  "finalNetRevenue": 164200,
  "iterationNote": "신규 SKU 3종에서 유효 판매 3개 (최종 8개의 37.5%). 리뷰 2건 각 5점 · 검색순위 12.08 2,182위 → 12.09 222위. 리뷰의 개별 인과효과 미검증."
};
