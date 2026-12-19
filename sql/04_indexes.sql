-- Each index starts with fields used in the most common equality predicates.
CREATE INDEX ix_orders_status_date ON orders(status,ordered_at);
CREATE INDEX ix_orders_buyer_date ON orders(customer_id,ordered_at);
CREATE INDEX ix_items_product_order ON order_items(product_id,order_id);
CREATE INDEX ix_customers_region_city ON customers(region,city);
CREATE INDEX ix_reviews_sku_rating ON reviews(product_id,rating);
ANALYZE TABLE orders,order_items,payments,customers,products,reviews;
