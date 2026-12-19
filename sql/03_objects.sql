-- One row per successful order. Use this view for counts and order value.
CREATE VIEW v_sales AS
SELECT o.order_id, o.ordered_at, o.customer_id, o.channel, p.method,
       p.amount AS revenue, c.city, c.region
FROM orders o
JOIN payments p ON p.order_id=o.order_id
JOIN customers c ON c.customer_id=o.customer_id
WHERE o.status='Delivered' AND p.state='Captured';

-- One row per product per successful order. Never sum the full order value here.
CREATE VIEW v_lines AS
SELECT s.order_id,s.ordered_at,s.customer_id,s.channel,s.city,s.region,
       i.product_id,p.product_name,p.category,i.quantity,i.unit_price,
       i.unit_discount,i.line_total AS revenue,
       i.line_total-i.quantity*p.unit_cost AS gross_profit
FROM v_sales s JOIN order_items i ON i.order_id=s.order_id
JOIN products p ON p.product_id=i.product_id;

CREATE VIEW v_monthly AS
SELECT DATE_FORMAT(ordered_at,'%Y-%m') AS period,COUNT(*) AS orders,
       COUNT(DISTINCT customer_id) AS buyers,SUM(revenue) AS revenue,
       ROUND(AVG(revenue),2) AS avg_order_value
FROM v_sales GROUP BY DATE_FORMAT(ordered_at,'%Y-%m');

CREATE VIEW v_customers AS
SELECT c.customer_id,c.display_name,c.joined_on,c.city,c.region,
       MIN(s.ordered_at) AS first_order,MAX(s.ordered_at) AS last_order,
       COUNT(s.order_id) AS purchases,COALESCE(SUM(s.revenue),0) AS lifetime_spend
FROM customers c LEFT JOIN v_sales s ON s.customer_id=c.customer_id
GROUP BY c.customer_id,c.display_name,c.joined_on,c.city,c.region;

CREATE VIEW v_products AS
SELECT p.product_id,p.product_name,p.category,COUNT(l.order_id) AS orders,
       COALESCE(SUM(l.quantity),0) AS units,COALESCE(SUM(l.revenue),0) AS revenue,
       COALESCE(SUM(l.gross_profit),0) AS gross_profit,
       COUNT(r.review_id) AS reviews,ROUND(AVG(r.rating),2) AS rating
FROM products p LEFT JOIN v_lines l ON l.product_id=p.product_id
LEFT JOIN reviews r ON r.order_id=l.order_id AND r.product_id=l.product_id
GROUP BY p.product_id,p.product_name,p.category;

DELIMITER $$
CREATE PROCEDURE sales_between(IN date_from DATE, IN date_until DATE)
READS SQL DATA
BEGIN
  IF date_from IS NULL OR date_until IS NULL OR date_from >= date_until THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Use a start date before the exclusive end date';
  END IF;
  SELECT channel, COUNT(*) AS orders, COUNT(DISTINCT customer_id) AS buyers,
         SUM(revenue) AS revenue, ROUND(AVG(revenue),2) AS avg_order_value
  FROM v_sales WHERE ordered_at >= date_from AND ordered_at < date_until
  GROUP BY channel ORDER BY revenue DESC;
END$$

CREATE PROCEDURE customer_report(IN buyer_id INT)
READS SQL DATA
BEGIN
  IF NOT EXISTS (SELECT 1 FROM customers WHERE customer_id=buyer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Unknown customer';
  END IF;
  SELECT * FROM v_customers WHERE customer_id=buyer_id;
  SELECT order_id,ordered_at,channel,method,revenue
  FROM v_sales WHERE customer_id=buyer_id ORDER BY ordered_at DESC,order_id DESC;
END$$

CREATE TRIGGER track_status AFTER UPDATE ON orders
FOR EACH ROW
BEGIN
  IF OLD.status <> NEW.status THEN
    INSERT INTO order_status_log(order_id,previous_status,new_status)
    VALUES (NEW.order_id,OLD.status,NEW.status);
  END IF;
END$$

CREATE TRIGGER verify_review BEFORE INSERT ON reviews
FOR EACH ROW
BEGIN
  IF NOT EXISTS (SELECT 1 FROM v_sales WHERE order_id=NEW.order_id
                 AND DATE(ordered_at)<=NEW.reviewed_on) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Reviews require an eligible delivered order';
  END IF;
END$$
DELIMITER ;
