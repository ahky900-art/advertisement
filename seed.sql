-- Synthetic sample ONLY. Not actual sales, performance, or order history.
-- Run after schema.sql. This demo seed is deliberately excluded from KPI claims.
INSERT INTO products (sku,name,listed_price_krw,observed_at)
VALUES ('DEMO-10','[DEMO] 과메기 10미 야채세트',30000,NULL),
       ('DEMO-20','[DEMO] 과메기 20미 야채세트',44000,NULL)
ON CONFLICT (sku) DO NOTHING;
-- No fabricated orders, ad conversions, approval execution, or sales rows.
