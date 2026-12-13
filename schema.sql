-- IMEN491W local reproducibility reference schema.
-- This is a reference design, NOT proof that the deployed backend uses it.
CREATE TABLE IF NOT EXISTS products (
  id BIGSERIAL PRIMARY KEY,
  sku TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  listed_price_krw NUMERIC(12,2) CHECK(listed_price_krw>=0),
  unit_cogs_krw NUMERIC(12,2),
  shipping_krw NUMERIC(12,2),
  platform_fee_krw NUMERIC(12,2),
  observed_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS order_events (
  id BIGSERIAL PRIMARY KEY,
  order_external_id TEXT UNIQUE NOT NULL,
  sku TEXT REFERENCES products(sku),
  ordered_at TIMESTAMPTZ NOT NULL,
  order_status TEXT NOT NULL CHECK(order_status IN ('paid','cancelled','returned','fulfilled')),
  revenue_krw NUMERIC(12,2) NOT NULL,
  cogs_krw NUMERIC(12,2),
  shipping_krw NUMERIC(12,2),
  platform_fee_krw NUMERIC(12,2),
  source TEXT NOT NULL DEFAULT 'manual'
);
CREATE TABLE IF NOT EXISTS ad_daily (
  id BIGSERIAL PRIMARY KEY,
  report_date DATE NOT NULL,
  channel TEXT NOT NULL,
  campaign_id TEXT NOT NULL,
  impressions INTEGER CHECK(impressions>=0),
  clicks INTEGER CHECK(clicks>=0),
  conversions NUMERIC(12,2),
  attributed_revenue_krw NUMERIC(12,2),
  ad_spend_krw NUMERIC(12,2),
  source TEXT NOT NULL DEFAULT 'manual',
  UNIQUE(report_date,channel,campaign_id)
);
CREATE TABLE IF NOT EXISTS agent_drafts (
  id BIGSERIAL PRIMARY KEY,
  draft_type TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','executing','succeeded','failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  executed_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS approval_audit (
  id BIGSERIAL PRIMARY KEY,
  draft_id BIGINT REFERENCES agent_drafts(id),
  action TEXT NOT NULL,
  actor TEXT NOT NULL,
  action_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  external_request_id TEXT,
  result_json JSONB
);
CREATE TABLE IF NOT EXISTS funnel_iterations (
  id BIGSERIAL PRIMARY KEY,
  iteration INTEGER NOT NULL,
  period_start DATE,
  period_end DATE,
  problem TEXT,
  action_taken TEXT,
  before_metrics JSONB,
  after_metrics JSONB,
  takeaway TEXT
);
