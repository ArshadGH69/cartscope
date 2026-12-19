USE cartscope_demo;
-- Same workload and data in both cases. IGNORE INDEX simulates the missing date index.
EXPLAIN ANALYZE
SELECT COUNT(*) AS fulfilled FROM orders IGNORE INDEX(ix_orders_status_date)
WHERE status='Delivered' AND ordered_at>='2026-11-01' AND ordered_at<'2026-11-08';

EXPLAIN ANALYZE
SELECT COUNT(*) AS fulfilled FROM orders
WHERE status='Delivered' AND ordered_at>='2026-11-01' AND ordered_at<'2026-11-08';

EXPLAIN ANALYZE
SELECT order_id,ordered_at FROM orders
WHERE customer_id=3304 ORDER BY ordered_at DESC LIMIT 5;
