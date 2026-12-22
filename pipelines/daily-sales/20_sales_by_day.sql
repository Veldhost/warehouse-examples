-- One row per day, country and product. A run updates the rows it finds by key.
CREATE OR REFRESH TABLE sales_by_day KEY (sale_date, country, product) AS
SELECT CAST(created_at AS DATE) AS sale_date,
       country,
       product,
       COUNT(*) AS orders,
       SUM(quantity) AS units,
       SUM(revenue) AS revenue
FROM paid_orders
GROUP BY CAST(created_at AS DATE), country, product;
