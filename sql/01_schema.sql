-- CartScope | MySQL 8.4 | Run in a new schema. No existing tables are dropped.
CREATE DATABASE cartscope_demo CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE cartscope_demo;
SET NAMES utf8mb4;

CREATE TABLE customers (
  customer_id INT PRIMARY KEY,
  display_name VARCHAR(80) NOT NULL,
  email VARCHAR(140) NOT NULL UNIQUE,
  city VARCHAR(60) NOT NULL,
  region ENUM('North','South','East','West') NOT NULL,
  joined_on DATE NOT NULL
) ENGINE=InnoDB;

CREATE TABLE products (
  product_id INT PRIMARY KEY,
  product_name VARCHAR(90) NOT NULL,
  category VARCHAR(45) NOT NULL,
  list_price DECIMAL(12,2) NOT NULL CHECK (list_price > 0),
  unit_cost DECIMAL(12,2) NOT NULL CHECK (unit_cost >= 0)
) ENGINE=InnoDB;

CREATE TABLE orders (
  order_id INT PRIMARY KEY,
  customer_id INT NOT NULL,
  ordered_at DATETIME NOT NULL,
  channel ENUM('Website','Mobile app','Marketplace') NOT NULL,
  status ENUM('Processing','Delivered','Returned','Cancelled') NOT NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
) ENGINE=InnoDB;

CREATE TABLE order_items (
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity SMALLINT NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(12,2) NOT NULL CHECK (unit_price > 0),
  unit_discount DECIMAL(12,2) NOT NULL DEFAULT 0,
  CHECK (unit_discount BETWEEN 0 AND unit_price),
  line_total DECIMAL(14,2) GENERATED ALWAYS AS (quantity * (unit_price - unit_discount)) STORED,
  PRIMARY KEY (order_id, product_id),
  FOREIGN KEY (order_id) REFERENCES orders(order_id),
  FOREIGN KEY (product_id) REFERENCES products(product_id)
) ENGINE=InnoDB;

-- The model assumes one payment attempt per order, with full refunds only.
CREATE TABLE payments (
  payment_id INT PRIMARY KEY,
  order_id INT NOT NULL UNIQUE,
  method ENUM('UPI','Card','Cash on delivery','Net banking') NOT NULL,
  state ENUM('Authorized','Captured','Refunded','Failed') NOT NULL,
  amount DECIMAL(14,2) NOT NULL CHECK (amount >= 0),
  FOREIGN KEY (order_id) REFERENCES orders(order_id)
) ENGINE=InnoDB;

CREATE TABLE reviews (
  review_id INT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  rating TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  reviewed_on DATE NOT NULL,
  UNIQUE (order_id, product_id),
  FOREIGN KEY (order_id, product_id) REFERENCES order_items(order_id, product_id)
) ENGINE=InnoDB;

CREATE TABLE order_status_log (
  change_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  previous_status VARCHAR(20) NOT NULL,
  new_status VARCHAR(20) NOT NULL,
  changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(order_id)
) ENGINE=InnoDB;
