# 오너클랜 신규 브랜치 적용 (원본 advertisement-main.zip 기준)

1. `git switch -c feature/ownerclan-auto-listing` 후 이 ZIP의 파일을 저장소 루트에 복사. `agent-api/main.py`는 원본 기준 마지막 3줄만 추가하므로 최신 main.py에 변경이 있다면 덮어쓰지 말고 그 3줄만 추가.
2. Render 기존 Agent API 서비스의 Environment에 `OWNERCLAN_ID`, `OWNERCLAN_PASSWORD` (또는 `OWNERCLAN_TOKEN`), `OWNERCLAN_OPERATOR_TOKEN` (python -c "import secrets; print(secrets.token_urlsafe(32))"), `OWNERCLAN_DB_PATH` (영속 디스크의 절대경로), `OWNERCLAN_ENABLE_WRITES=0` 설정. 기존 NAVER 변수는 유지. 무료 Render 임시 디스크는 사용 금지: 영속 디스크 또는 로컬 서버에서 실행. 기존 requirements.txt 그대로 사용.
3. 새 브랜치를 push하고 테스트용 Render 서비스에 배포하거나 로컬에서 agent-api 디렉터리로 이동, `pip install -r requirements.txt`, `uvicorn main:app --port 8001` 실행. 로컬 UI는 저장소 루트에서 `python -m http.server 8000` 실행 후 http://localhost:8000/ownerclan.html 접속, API 주소 http://localhost:8001 입력. 브랜치 push만으로 기존 GitHub Pages가 바뀌지는 않음.
4. 오너클랜 판매사 API 접근 확인: https://ownerclan.com/V2/service/api-center-info.php . 화면에 관리자 토큰 입력 후 검색. 등록은 아직 비활성화.
5. 공급사 사진 재사용 권한, 상품 상세 설명과 판매 제한을 직접 검토. 원본 사진 URL의 정확한 호스트를 확인하여 `OWNERCLAN_IMAGE_HOSTS`에 쉼표 구분으로 설정. 신뢰한 공급사 호스트만 허용. 네이버 대표 이미지는 공식 이미지 업로드 API를 거친 원본 사진 사용.
6. 각 후보의 상품별 메타데이터 JSON 입력. 구조는 아래와 같으며 실제 값은 판매자센터 및 공급사 정보에서 가져와야 함. 식품/전자제품 등 고시 및 인증은 품목별로 다르므로 AI 추정 금지. 기존 과메기 상품 정보를 다른 품목에 복사하면 안 됨.

```json
{
  "leafCategoryId": "실제 네이버 최하위 카테고리 ID",
  "deliveryInfo": {},
  "detailAttribute": {
    "productInfoProvidedNotice": {},
    "originAreaInfo": {},
    "afterServiceInfo": {}
  },
  "smartstoreChannelProduct": {}
}
```
위 빈 객체는 구조 설명이며 실제 등록 가능한 예시가 아님. 실제 스펙: https://apicenter.commerce.naver.com/docs/commerce-api/current/create-product-product

7. 첫 상품만 승인하고 `OWNERCLAN_ENABLE_WRITES=1`로 변경하여 등록. 판매자센터에서 확인. 동일 DB를 계속 사용해야 누적 100건 제한이 유지됨. 등록 실패/응답 불확실 건도 슬롯을 예약하여 자동 재시도를 막음. 담당자가 판매자센터에서 OC_상품코드 확인 전 DB 기록 삭제 금지. 이미 다른 경로에서 등록한 상품은 별도 확인 필요.
8. 성공하면 승인한 후보를 일괄 등록. 현재는 조회 결과 최대 500개 내 최저 총원가순이며 전체 오너클랜 최저가는 보장하지 않음. 100개는 이 기능의 누적 등록 시도 제한이며 기존 스마트스토어 전체 상품 수 제한이 아님.

## 범위
원본 이미지/상세 HTML 사용. AI 문구 생성, 정기 실행, 주문 자동 발주, 재고/가격 동기화, 카테고리 자동 매핑 미구현. 수수료는 사용자가 입력하는 가정, 반품비/광고비 등 추가 비용은 별도. 판매 전 반드시 공급사 주문·배송·반품 처리 절차를 정할 것. 오너클랜/네이버 실계정 테스트 필요. 기존 대시보드 코드는 변경하지 않음. 페이지 주소를 직접 열어 사용.
