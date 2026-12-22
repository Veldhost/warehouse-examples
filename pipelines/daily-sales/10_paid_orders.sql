-- Paid orders with the revenue worked out once, so every report agrees.
CREATE OR REFRESH TABLE paid_orders KEY (order_id) AS
SELECT order_id,
       created_at,
       country,
       product,
       quantity,
       quantity * unit_price AS revenue
FROM sample_orders
WHERE status = 'paid';
