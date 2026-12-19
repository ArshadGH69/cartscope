-- CartScope | Analytics library | Amounts in INR, dates in India local time
-- Run after Install.sql. Each numbered query is independent.
USE cartscope_demo;

-- Q01 | Sales | Monthly sales and order value
SELECT period,orders,buyers,revenue,avg_order_value
FROM v_monthly
ORDER BY period;

-- Q02 | Sales | Month-over-month revenue growth
WITH lagged AS (
  SELECT period,revenue,LAG(revenue) OVER (ORDER BY period) AS prior
  FROM v_monthly
)
SELECT period,revenue,prior,
       ROUND(100*(revenue-prior)/NULLIF(prior,0),2) AS growth_pct
FROM lagged ORDER BY period;

-- Q03 | Sales | Revenue for matching months one year apart
SELECT a.period,a.revenue,b.revenue AS prior_year,
       ROUND(100*(a.revenue-b.revenue)/NULLIF(b.revenue,0),2) AS growth_pct
FROM v_monthly a JOIN v_monthly b
  ON CONCAT(CAST(LEFT(b.period,4) AS UNSIGNED)+1,RIGHT(b.period,3))=a.period
ORDER BY a.period;

-- Q04 | Sales | Three-month moving average
SELECT period,revenue,
       ROUND(AVG(revenue) OVER (ORDER BY period ROWS BETWEEN 2 PRECEDING AND CURRENT ROW),2) AS moving_avg
FROM v_monthly ORDER BY period;

-- Q05 | Sales | Running revenue within each calendar year
SELECT period,revenue,SUM(revenue) OVER (
  PARTITION BY LEFT(period,4) ORDER BY period
) AS year_to_date
FROM v_monthly ORDER BY period;

-- Q06 | Sales | Ten highest-revenue days
SELECT DATE(ordered_at) AS sale_day,COUNT(*) AS orders,SUM(revenue) AS revenue
FROM v_sales GROUP BY DATE(ordered_at)
ORDER BY revenue DESC,sale_day LIMIT 10;

-- Q07 | Sales | Order value distribution
SELECT CASE WHEN revenue<1000 THEN 'Under 1k'
            WHEN revenue<3000 THEN '1k to under 3k'
            WHEN revenue<5000 THEN '3k to under 5k'
            ELSE '5k and up' END AS bucket,
       COUNT(*) AS orders,SUM(revenue) AS revenue
FROM v_sales GROUP BY bucket ORDER BY MIN(revenue);

-- Q08 | Sales | Average basket size
WITH basket AS (
  SELECT order_id,COUNT(*) AS distinct_products,SUM(quantity) AS units
  FROM v_lines GROUP BY order_id
)
SELECT ROUND(AVG(distinct_products),2) AS products_per_order,
       ROUND(AVG(units),2) AS units_per_order FROM basket;

-- Q09 | Sales | Revenue before and after discounts
SELECT SUM(quantity*unit_price) AS list_value,
       SUM(quantity*unit_discount) AS discounts,SUM(revenue) AS net_revenue,
       ROUND(100*SUM(quantity*unit_discount)/NULLIF(SUM(quantity*unit_price),0),2) AS discount_pct
FROM v_lines;

-- Q10 | Sales | Monthly gross margin
SELECT DATE_FORMAT(ordered_at,'%Y-%m') AS period,SUM(revenue) AS revenue,
       SUM(gross_profit) AS gross_profit,
       ROUND(100*SUM(gross_profit)/NULLIF(SUM(revenue),0),2) AS margin_pct
FROM v_lines GROUP BY period ORDER BY period;

-- Q11 | Sales | Best month by channel
WITH months AS (
  SELECT channel,DATE_FORMAT(ordered_at,'%Y-%m') AS period,SUM(revenue) AS revenue
  FROM v_sales GROUP BY channel,period
), ranked AS (
  SELECT *,DENSE_RANK() OVER (PARTITION BY channel ORDER BY revenue DESC) AS pos FROM months
)
SELECT channel,period,revenue FROM ranked WHERE pos=1 ORDER BY channel;

-- Q12 | Customers | Highest lifetime spend
SELECT customer_id,display_name,city,purchases,lifetime_spend
FROM v_customers ORDER BY lifetime_spend DESC,customer_id LIMIT 20;

-- Q13 | Customers | One-time and repeat buyers
SELECT CASE WHEN purchases=0 THEN 'No purchase' WHEN purchases=1 THEN 'One order'
            ELSE 'Repeat buyer' END AS segment,
       COUNT(*) AS shoppers,SUM(lifetime_spend) AS revenue
FROM v_customers GROUP BY segment ORDER BY shoppers DESC;

-- Q14 | Customers | Repeat buyer rate
SELECT COUNT(*) AS buyers,SUM(purchases>1) AS repeat_buyers,
       ROUND(100*SUM(purchases>1)/COUNT(*),2) AS repeat_pct
FROM v_customers WHERE purchases>0;

-- Q15 | Customers | Spend by acquisition month
SELECT DATE_FORMAT(first_order,'%Y-%m') AS cohort,
       COUNT(*) AS buyers,ROUND(AVG(lifetime_spend),2) AS avg_observed_spend
FROM v_customers WHERE purchases>0 GROUP BY cohort ORDER BY cohort;

-- Q16 | Customers | Average days from sign-up to first sale
SELECT region,COUNT(*) AS buyers,ROUND(AVG(DATEDIFF(first_order,joined_on)),1) AS days_to_order
FROM v_customers WHERE purchases>0 GROUP BY region ORDER BY days_to_order;

-- Q17 | Customers | Buyers with no purchase in the last 90 days
SELECT customer_id,display_name,DATE(last_order) AS last_purchase,lifetime_spend
FROM v_customers
WHERE purchases>0 AND last_order<DATE_SUB('2026-12-01',INTERVAL 90 DAY)
ORDER BY lifetime_spend DESC,customer_id LIMIT 20;

-- Q18 | Customers | Days between the first two orders
WITH seq AS (
  SELECT customer_id,ordered_at,
         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY ordered_at,order_id) AS seq_no,
         LAG(ordered_at) OVER (PARTITION BY customer_id ORDER BY ordered_at,order_id) AS prior
  FROM v_sales
)
SELECT COUNT(*) AS repeat_buyers,ROUND(AVG(DATEDIFF(ordered_at,prior)),1) AS avg_gap_days
FROM seq WHERE seq_no=2;

-- Q19 | Customers | Retention in the next calendar month
WITH cohort AS (
  SELECT customer_id,DATE_FORMAT(first_order,'%Y-%m') AS joined_month,
         DATE_ADD(LAST_DAY(first_order),INTERVAL 1 DAY) AS next_month
  FROM v_customers WHERE first_order<'2026-11-01'
)
SELECT joined_month,COUNT(DISTINCT c.customer_id) AS cohort_size,
       COUNT(DISTINCT s.customer_id) AS retained,
       ROUND(100*COUNT(DISTINCT s.customer_id)/COUNT(DISTINCT c.customer_id),2) AS retention_pct
FROM cohort c LEFT JOIN v_sales s ON s.customer_id=c.customer_id
  AND s.ordered_at>=c.next_month AND s.ordered_at<DATE_ADD(c.next_month,INTERVAL 1 MONTH)
GROUP BY joined_month ORDER BY joined_month;

-- Q20 | Customers | Recency, frequency and monetary scores
WITH scores AS (
  SELECT customer_id,NTILE(5) OVER (ORDER BY last_order,customer_id) AS r,
         NTILE(5) OVER (ORDER BY purchases,customer_id) AS f,
         NTILE(5) OVER (ORDER BY lifetime_spend,customer_id) AS m
  FROM v_customers WHERE purchases>0
)
SELECT customer_id,r,f,m,r+f+m AS score
FROM scores ORDER BY score DESC,customer_id LIMIT 25;

-- Q21 | Customers | First-time and returning orders by month
WITH seq AS (
  SELECT ordered_at,ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY ordered_at,order_id) AS pos
  FROM v_sales
)
SELECT DATE_FORMAT(ordered_at,'%Y-%m') AS period,SUM(pos=1) AS first_orders,
       SUM(pos>1) AS repeat_orders FROM seq GROUP BY period ORDER BY period;

-- Q22 | Customers | Customers who used more than one channel
WITH reach AS (
  SELECT customer_id,COUNT(DISTINCT channel) AS channels_used
  FROM v_sales GROUP BY customer_id
)
SELECT channels_used,COUNT(*) AS buyers FROM reach
GROUP BY channels_used ORDER BY channels_used;

-- Q23 | Products | Revenue and margin by category
SELECT category,SUM(units) AS units,SUM(revenue) AS revenue,SUM(gross_profit) AS gross_profit,
       ROUND(100*SUM(gross_profit)/NULLIF(SUM(revenue),0),2) AS margin_pct
FROM v_products GROUP BY category ORDER BY revenue DESC;

-- Q24 | Products | Best-selling products by units
SELECT product_name,category,units,revenue,rating
FROM v_products ORDER BY units DESC,product_id LIMIT 15;

-- Q25 | Products | Top three products in every category
WITH ranked AS (
  SELECT category,product_name,revenue,
         ROW_NUMBER() OVER (PARTITION BY category ORDER BY revenue DESC,product_id) AS pos
  FROM v_products
)
SELECT * FROM ranked WHERE pos<=3 ORDER BY category,pos;

-- Q26 | Products | Contribution to total revenue
SELECT product_name,revenue,
       ROUND(100*revenue/NULLIF(SUM(revenue) OVER (),0),2) AS share_pct
FROM v_products ORDER BY revenue DESC,product_id LIMIT 15;

-- Q27 | Products | Number of SKUs needed to reach 80 percent of revenue
WITH running AS (
  SELECT product_id,revenue,SUM(revenue) OVER (ORDER BY revenue DESC,product_id) AS cumulative,
         SUM(revenue) OVER () AS total FROM v_products
)
SELECT COUNT(*) AS sku_count FROM running WHERE cumulative-revenue<total*0.8;

-- Q28 | Products | Most profitable items
SELECT product_name,category,units,gross_profit FROM v_products
ORDER BY gross_profit DESC,product_id LIMIT 15;

-- Q29 | Products | Items below their category average
WITH compared AS (
  SELECT category,product_name,revenue,
         ROUND(AVG(revenue) OVER (PARTITION BY category),2) AS category_avg FROM v_products
)
SELECT * FROM compared WHERE revenue<category_avg
ORDER BY revenue/category_avg,product_name LIMIT 15;

-- Q30 | Products | Frequently purchased product pairs
WITH pairs AS (
  SELECT a.product_id AS sku_a,b.product_id AS sku_b,COUNT(*) AS baskets
  FROM order_items a JOIN order_items b
    ON b.order_id=a.order_id AND b.product_id>a.product_id
  JOIN v_sales s ON s.order_id=a.order_id
  GROUP BY a.product_id,b.product_id
)
SELECT p.product_name AS first_item,q.product_name AS second_item,baskets
FROM pairs JOIN products p ON p.product_id=sku_a JOIN products q ON q.product_id=sku_b
ORDER BY baskets DESC,sku_a,sku_b LIMIT 12;

-- Q31 | Products | Repeat purchase by category
WITH shopper AS (
  SELECT category,customer_id,COUNT(DISTINCT order_id) AS purchases
  FROM v_lines GROUP BY category,customer_id
)
SELECT category,COUNT(*) AS buyers,SUM(purchases>1) AS repeat_buyers,
       ROUND(100*SUM(purchases>1)/COUNT(*),2) AS repeat_pct
FROM shopper GROUP BY category ORDER BY repeat_pct DESC;

-- Q32 | Products | Products with strong reviews
SELECT product_name,reviews,rating,units FROM v_products WHERE reviews>=80
ORDER BY rating DESC,reviews DESC,product_id LIMIT 10;

-- Q33 | Products | Low ratings by category
SELECT p.category,COUNT(*) AS reviews,SUM(r.rating<=2) AS low_ratings,
       ROUND(100*SUM(r.rating<=2)/COUNT(*),2) AS low_pct
FROM reviews r JOIN products p ON p.product_id=r.product_id
GROUP BY p.category ORDER BY low_pct DESC;

-- Q34 | Markets | Regional sales and basket value
SELECT region,COUNT(*) AS orders,COUNT(DISTINCT customer_id) AS buyers,
       SUM(revenue) AS revenue,ROUND(AVG(revenue),2) AS avg_order_value
FROM v_sales GROUP BY region ORDER BY revenue DESC;

-- Q35 | Markets | Cities ranked by sales
SELECT city,region,COUNT(*) AS orders,SUM(revenue) AS revenue
FROM v_sales GROUP BY region,city ORDER BY revenue DESC,city;

-- Q36 | Markets | Best-performing category in each city
WITH totals AS (
  SELECT city,category,SUM(revenue) AS revenue FROM v_lines GROUP BY city,category
), ranked AS (
  SELECT *,DENSE_RANK() OVER (PARTITION BY city ORDER BY revenue DESC) AS pos FROM totals
)
SELECT city,category,revenue FROM ranked WHERE pos=1 ORDER BY revenue DESC;

-- Q37 | Markets | Channel share of regional revenue
WITH totals AS (
  SELECT region,channel,SUM(revenue) AS revenue FROM v_sales GROUP BY region,channel
)
SELECT region,channel,revenue,
       ROUND(100*revenue/SUM(revenue) OVER (PARTITION BY region),2) AS region_pct
FROM totals ORDER BY region,revenue DESC;

-- Q38 | Markets | Sales by day of the week
SELECT WEEKDAY(ordered_at)+1 AS weekday_number,DAYNAME(ordered_at) AS weekday_name,
       COUNT(*) AS orders,SUM(revenue) AS revenue
FROM v_sales GROUP BY weekday_number,weekday_name ORDER BY weekday_number;

-- Q39 | Markets | Busiest hours by successful orders
SELECT HOUR(ordered_at) AS hour_ist,COUNT(*) AS orders,SUM(revenue) AS revenue
FROM v_sales GROUP BY hour_ist ORDER BY orders DESC,hour_ist;

-- Q40 | Markets | Preferred payment method by region
WITH counts AS (
  SELECT region,method,COUNT(*) AS orders FROM v_sales GROUP BY region,method
), ranked AS (
  SELECT *,DENSE_RANK() OVER (PARTITION BY region ORDER BY orders DESC) AS pos FROM counts
)
SELECT region,method,orders FROM ranked WHERE pos=1 ORDER BY region;

-- Q41 | Markets | Average discount by channel
SELECT channel,SUM(quantity) AS units,
       ROUND(SUM(unit_discount*quantity)/SUM(quantity),2) AS discount_per_unit,
       ROUND(100*SUM(unit_discount*quantity)/SUM(unit_price*quantity),2) AS discount_pct
FROM v_lines GROUP BY channel ORDER BY discount_pct DESC;

-- Q42 | Markets | Registered shoppers who have never purchased
SELECT c.region,COUNT(*) AS inactive_signups
FROM customers c WHERE NOT EXISTS (
  SELECT 1 FROM v_sales s WHERE s.customer_id=c.customer_id
)
GROUP BY c.region ORDER BY inactive_signups DESC;

-- Q43 | Markets | Highest-spending customer per region
WITH ranked AS (
  SELECT region,display_name,lifetime_spend,
         DENSE_RANK() OVER (PARTITION BY region ORDER BY lifetime_spend DESC) AS pos
  FROM v_customers
)
SELECT region,display_name,lifetime_spend FROM ranked WHERE pos=1 ORDER BY region;

-- Q44 | Markets | Cross-category buying
WITH breadth AS (
  SELECT customer_id,COUNT(DISTINCT category) AS categories FROM v_lines GROUP BY customer_id
)
SELECT categories,COUNT(*) AS buyers FROM breadth GROUP BY categories ORDER BY categories;

-- Q45 | Operations | Orders by fulfilment and payment state
SELECT o.status,p.state,COUNT(*) AS orders,SUM(p.amount) AS attempted_value
FROM orders o JOIN payments p ON p.order_id=o.order_id
GROUP BY o.status,p.state ORDER BY orders DESC;

-- Q46 | Operations | Monthly cancellation and return rates
SELECT DATE_FORMAT(ordered_at,'%Y-%m') AS period,COUNT(*) AS placed,
       ROUND(100*SUM(status='Cancelled')/COUNT(*),2) AS cancelled_pct,
       ROUND(100*SUM(status='Returned')/NULLIF(SUM(status IN ('Returned','Delivered')),0),2) AS returned_pct
FROM orders GROUP BY period ORDER BY period;

-- Q47 | Operations | Refunded amount by payment method
SELECT method,COUNT(*) AS refunds,SUM(amount) AS refund_value
FROM payments WHERE state='Refunded' GROUP BY method ORDER BY refund_value DESC;

-- Q48 | Operations | Delivery and cancellation by channel
SELECT channel,COUNT(*) AS placed,SUM(status='Delivered') AS delivered,
       SUM(status='Cancelled') AS cancelled,ROUND(100*SUM(status='Delivered')/COUNT(*),2) AS delivered_pct
FROM orders GROUP BY channel ORDER BY delivered_pct DESC;

-- Q49 | Operations | Review coverage by category
SELECT category,SUM(orders) AS purchased_lines,SUM(reviews) AS reviews,
       ROUND(100*SUM(reviews)/SUM(orders),2) AS reviewed_pct
FROM v_products GROUP BY category ORDER BY reviewed_pct DESC;

-- Q50 | Operations | Review turnaround time
SELECT p.category,ROUND(AVG(DATEDIFF(r.reviewed_on,o.ordered_at)),1) AS avg_days
FROM reviews r JOIN products p ON p.product_id=r.product_id
JOIN orders o ON r.order_id=o.order_id GROUP BY p.category ORDER BY avg_days;

-- Q51 | Operations | Products with the highest return rate
SELECT p.product_name,COUNT(*) AS shipped_orders,SUM(o.status='Returned') AS returned_orders,
       ROUND(100*SUM(o.status='Returned')/COUNT(*),2) AS return_pct
FROM order_items i JOIN orders o ON i.order_id=o.order_id
JOIN products p ON p.product_id=i.product_id
WHERE o.status IN ('Returned','Delivered')
GROUP BY p.product_id,p.product_name HAVING COUNT(*)>=100
ORDER BY return_pct DESC,p.product_id LIMIT 10;

-- Q52 | Operations | Payment amount against basket value
WITH baskets AS (
  SELECT order_id,SUM(line_total) AS basket FROM order_items GROUP BY order_id
)
SELECT COUNT(*) AS checked_orders,
       SUM(p.amount IS NULL OR b.basket IS NULL OR p.amount<>b.basket) AS mismatches
FROM orders o LEFT JOIN payments p ON p.order_id=o.order_id
LEFT JOIN baskets b ON b.order_id=o.order_id;

-- Q53 | Operations | Reconcile revenue across reporting grains
SELECT a.order_revenue,b.line_revenue,c.customer_revenue,d.product_revenue,
       a.order_revenue-b.line_revenue AS difference
FROM (SELECT SUM(revenue) AS order_revenue FROM v_sales) a
CROSS JOIN (SELECT SUM(revenue) AS line_revenue FROM v_lines) b
CROSS JOIN (SELECT SUM(lifetime_spend) AS customer_revenue FROM v_customers) c
CROSS JOIN (SELECT SUM(revenue) AS product_revenue FROM v_products) d;

-- Q54 | Operations | Verify purchase and review dates
SELECT COUNT(*) AS checked_reviews,
       SUM(r.reviewed_on<DATE(o.ordered_at) OR o.status<>'Delivered') AS invalid_reviews
FROM reviews r JOIN orders o ON r.order_id=o.order_id;

-- Q55 | Operations | Current open order value by channel
SELECT o.channel,COUNT(*) AS processing_orders,SUM(p.amount) AS authorized_amount
FROM orders o JOIN payments p ON p.order_id=o.order_id
WHERE o.status='Processing' AND p.state='Authorized'
GROUP BY o.channel ORDER BY authorized_amount DESC;
