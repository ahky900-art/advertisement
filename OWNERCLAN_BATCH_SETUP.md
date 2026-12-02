# Ownerclan Sales Agent — 30/50 → top K → Smart Store

## Update the existing feature branch

Extract this archive into a temporary directory, then copy the files under `agent-api` to the corresponding directory in the existing Git repository. The archive does not overwrite `main.py` or the original dashboard. It adds an isolated entry point `ownerclan_app.py`.

In the repository:

```powershell
git switch feature/ownerclan-auto-listing
git add agent-api/ownerclan.py agent-api/ownerclan_auth.py agent-api/ownerclan_ui.html agent-api/ownerclan_app.py agent-api/requirements.txt agent-api/test_ownerclan.py OWNERCLAN_BATCH_SETUP.md
git commit -m "Add ranked sourcing, promotional images and Smart Store publishing"
git push
```

Check `requirements.txt` against the current branch before overwriting if it has other new dependencies. The included requirements preserve the original archive's dependencies and add Pillow, psycopg and bleach.

## Render configuration

Use the existing independent `ownerclan-sales-agent` service. Keep branch `feature/ownerclan-auto-listing`, root `agent-api`, build `pip install -r requirements.txt`. Change **Start Command** to `uvicorn ownerclan_app:app --host 0.0.0.0 --port $PORT`. This dedicated app avoids exposing the legacy dashboard's public endpoints when commerce credentials are installed. Existing login variables stay unchanged.

Environment (never commit secrets):

- `OWNERCLAN_ID`, `OWNERCLAN_PASSWORD`: existing Ownerclan seller credentials.
- `OWNERCLAN_ADMIN_ID`, `OWNERCLAN_ADMIN_PASSWORD_HASH`, `OWNERCLAN_SESSION_SECRET`: existing login config.
- `OWNERCLAN_PUBLIC_ORIGIN`: `https://ownerclan-sales-agent.onrender.com` (default).
- `NAVER_COMMERCE_CLIENT_ID`, `NAVER_COMMERCE_CLIENT_SECRET`: existing commerce app's credentials, transferred securely by authorized administrator.
- `NAVER_COMMERCE_TOKEN_TYPE`: `SELLER` to match the original code; `SELF` if the existing app is configured for own-resource access.
- `NAVER_COMMERCE_ACCOUNT_ID`: actual seller account ID for SELLER; not needed for SELF.
- `OWNERCLAN_IMAGE_HOSTS`: comma-separated exact HTTPS supplier photo hostnames. Search result displays the hostnames; verify they belong to the supplier and are permitted before adding.
- `OWNERCLAN_ENABLE_WRITES`: **0 initially**.
- `OWNERCLAN_DATABASE_URL`: persistent PostgreSQL connection URL. In Render, New > Postgres, same region as the service, then copy Internal Database URL to this variable. Free Postgres is time-limited (30 days) and unsuitable for ongoing production; back up/migrate before expiry. Do not replace a populated DB with an empty one.
- Alternative: `OWNERCLAN_PERSISTENT_DISK=1` and `OWNERCLAN_DB_PATH` pointing to a genuinely mounted persistent disk. Do not set the persistent flag for an ephemeral path. Free web service's `/tmp` is search-only.

If Naver IP restrictions apply, inspect Render service Connect > Outbound and register the allowed outbound addresses according to the Naver app's requirements. Do not delete existing team IP settings or rotate shared credentials. If you cannot add the required addresses, contact the existing app administrator.

## Test procedure

1. Deploy. Open `/health` (version should be `ownerclan-batch-v3`) and `/ownerclan/ui`. Sign in using existing administrator credentials.
2. Search for a narrow keyword, K=1, 30 results, a sensible price range. Search queries 10 items/page, ranks all results by wholesale + shipping, filters duplicates, stock >=10, eligible single-option products. Can choose 50 instead. No whole-catalog optimality guarantee. A later page timeout returns marked partial results; first page failure returns error. Existing Ownerclan permissions must allow `allItems`.
3. Set verified image hostnames. Use “홍보 이미지 미리보기” to test the 1000x1000 template with actual photo and KRW price. The template is deterministic, not generative AI. The listing title and original supplier description remain unchanged, and a neutral Korean caption plus the promotional image are added to the detail page.
4. Click “네이버 연결 확인”. Set up persistent database. Click “등록 기록 확인” to verify database access. If old registration records exist in another database, migrate them before enabling writes; no automatic migration. Limit is 100 distinct attempted SKUs within the configured ledger (including uncertain failures), not 100 products across unrelated storefront operations.
5. In “등록 정보 설정”, query the real Naver leaf category and disclosure fields. Optionally load shipping and AS fields from an existing product (reference only). Fill the common JSON metadata, then copy to candidates and adjust each product's actual data. Common template is not persisted between page reloads. For the exact Naver API schema see the references below. Never reuse food disclosures for gloves or fabricate origin, certification, return addresses, manufacturer or legal statements. The app only supports simple products, excludes certain regulated categories, and expects free shipping to customers because supplier shipping is included in the calculated selling price. Verify supplier restrictions, image rights, returns and fulfillment before approval.
6. Enable `OWNERCLAN_ENABLE_WRITES=1` and redeploy only when all credentials and persistent ledger are verified. Start with K=1. Verify candidate metadata, check the approval box, click “선정 상품 일괄 등록”, then confirm. The app rechecks price and eligibility, reserves a ledger entry, uploads original and promo images separately, and calls Naver product registration. Each product result is displayed; the batch stops on the first failure. Check the Smart Store seller dashboard. Do not retry an uncertain result without reconciling the ledger with the store (seller code `OC_<supplier code>`). Failed/uncertain attempts consume a slot. After a successful one-item test, increase K up to 10.

## Scope and limitations

- No live Ownerclan or Naver calls were made in development; account credentials and network access were not available. Search timeout, permissions, actual category schemas, shipping options and server IP restrictions can still block live operation.
- This is a rule-based sourcing and photo-composition agent. No paid AI generation, Naver paid ad campaign launch, automatic fulfillment, sales feedback loop, price/stock synchronization or unattended scheduled listing is included. Profit estimates assume the supplied fee percentage, single-unit shipping and no additional advertising, returns or tax costs. They are not actual profit or demand predictions.
- `allItems` public docs do not expose a price-sort argument; local rank is within scanned results. Unknown or unsupported products are skipped, so fewer than K candidates can be returned.
- Image rights and supplier details must be verified before publishing. The preview is not the actual marketplace listing.
- Code tests use mocked external calls and SQLite, not real authentication or PostgreSQL integration. Run `python -m unittest -v test_ownerclan` in `agent-api` after installing dependencies. Do not deploy with test authentication overrides; they are confined to tests.

References: https://www.ownerclan.com/V2/service/api-center-item.php ; https://apicenter.commerce.naver.com/docs/commerce-api/current/create-product-product ; https://apicenter.commerce.naver.com/docs/commerce-api/current/get-category-list-product ; https://apicenter.commerce.naver.com/docs/commerce-api/current/get-product-info-provided-notice-type-vo-product ; https://render.com/docs/free ; https://render.com/docs/postgresql-creating-connecting
