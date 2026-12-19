USE cartscope_demo;
CALL sales_between('2026-09-01','2026-12-01');
CALL customer_report(3304);

-- Demonstrate the audit trail without making a lasting change.
START TRANSACTION;
SET @example_id=(SELECT MIN(order_id) FROM orders WHERE status='Processing');
UPDATE orders SET status='Cancelled' WHERE order_id=@example_id;
SELECT order_id,previous_status,new_status,changed_at FROM order_status_log
WHERE order_id=@example_id;
ROLLBACK;
