-- StockSync B2B Seed Data — NovaGear E-Commerce (Fictional B2B Demo Dataset)
-- Demo Credentials:
--   Admin:    admin@novagear.ph        / Admin@2026!
--   Supplier: orders@apextech.ph       / Supplier@2026!
--   Supplier: fulfillment@metrocable.ph / Supplier@2026!
--   Supplier: dispatch@primecase.ph    / Supplier@2026!

SET search_path TO public, extensions;

BEGIN;

TRUNCATE TABLE stock_movements, po_items, purchase_orders, products, suppliers, users RESTART IDENTITY CASCADE;

-- 1. Users (1 Admin + 3 Supplier accounts)
INSERT INTO users (user_id, full_name, email, password_hash, role, created_at) VALUES
  (1, 'Elena Reyes', 'admin@novagear.ph', crypt('Admin@2026!', gen_salt('bf', 10)), 'admin', NOW() - INTERVAL '45 days'),
  (2, 'Marco Villanueva', 'orders@apextech.ph', crypt('Supplier@2026!', gen_salt('bf', 10)), 'supplier', NOW() - INTERVAL '44 days'),
  (3, 'Clarissa Tan', 'fulfillment@metrocable.ph', crypt('Supplier@2026!', gen_salt('bf', 10)), 'supplier', NOW() - INTERVAL '44 days'),
  (4, 'Rafael Mendoza', 'dispatch@primecase.ph', crypt('Supplier@2026!', gen_salt('bf', 10)), 'supplier', NOW() - INTERVAL '44 days');

-- 2. Suppliers
INSERT INTO suppliers (supplier_id, user_id, company_name, contact_person, phone, address, status) VALUES
  (1, 2, 'Apex Tech Wholesale', 'Marco Villanueva', '+63 917 555 0142', 'Unit 402 TechHub Bldg, Ortigas Center, Pasig City', 'Active'),
  (2, 3, 'Metro Cable & Power Corp.', 'Clarissa Tan', '+63 917 555 0288', '88 Shaw Blvd, Mandaluyong City', 'Active'),
  (3, 4, 'PrimeCase Distributors', 'Rafael Mendoza', '+63 917 555 0391', '19 Banawe St, Quezon City', 'Active');

-- 3. Products (12 SKUs across 4 categories)
--    - 3 SKUs at/below reorder_level (NG-PWR-101, NG-PWR-102, NG-CAS-301)
--    - 1 SKU exactly 2 units above reorder_level (NG-CBL-201: 12 vs 10)
INSERT INTO products (product_id, supplier_id, sku, product_name, category, unit_cost, current_stock, reorder_level, updated_at) VALUES
  (1, 1, 'NG-PWR-101', '65W GaN Dual-Port USB-C Charger', 'Charging & Power', 890.00, 6, 15, NOW() - INTERVAL '2 days'),
  (2, 2, 'NG-PWR-102', '20000mAh PD Fast Power Bank', 'Charging & Power', 1250.00, 0, 10, NOW() - INTERVAL '1 day'),
  (3, 1, 'NG-PWR-103', 'MagSafe 15W Wireless Charging Pad', 'Charging & Power', 620.00, 28, 12, NOW() - INTERVAL '5 days'),
  (4, 2, 'NG-CBL-201', 'Braided USB-C to USB-C 100W Cable (2m)', 'Cables & Hubs', 240.00, 12, 10, NOW() - INTERVAL '3 days'),
  (5, 2, 'NG-CBL-202', '7-in-1 Aluminum USB-C Multiport Hub', 'Cables & Hubs', 1180.00, 22, 10, NOW() - INTERVAL '4 days'),
  (6, 2, 'NG-CBL-203', 'HDMI 2.1 Ultra High Speed Cable (1.5m)', 'Cables & Hubs', 310.00, 40, 15, NOW() - INTERVAL '4 days'),
  (7, 3, 'NG-CAS-301', 'Aramid Fiber Slim Case (iPhone 16 Pro)', 'Protective Cases', 540.00, 8, 10, NOW() - INTERVAL '2 days'),
  (8, 3, 'NG-CAS-302', 'Tempered Glass Screen Protector (2-Pack)', 'Protective Cases', 195.00, 55, 20, NOW() - INTERVAL '6 days'),
  (9, 3, 'NG-CAS-303', 'Hardshell Laptop Sleeve 14-inch', 'Protective Cases', 760.00, 19, 8, NOW() - INTERVAL '6 days'),
  (10, 1, 'NG-AUD-401', 'ANC Wireless Earbuds Pro', 'Audio & Peripherals', 1650.00, 18, 8, NOW() - INTERVAL '5 days'),
  (11, 1, 'NG-AUD-402', 'Low-Profile Mechanical Wireless Keyboard', 'Audio & Peripherals', 2450.00, 14, 6, NOW() - INTERVAL '7 days'),
  (12, 3, 'NG-AUD-403', 'Ergonomic Vertical Wireless Mouse', 'Audio & Peripherals', 920.00, 25, 10, NOW() - INTERVAL '8 days');

-- 4. Purchase Orders (8 POs: 4 Received [3 on-time, 1 late], 1 Shipped, 1 Accepted, 1 Pending, 1 Declined)
INSERT INTO purchase_orders (po_id, po_number, supplier_id, created_by, status, total_amount, expected_delivery_date, received_date, invoice_ref, remarks, created_at) VALUES
  (1, 'PO-2026-0001', 1, 1, 'Received', 51600.00, CURRENT_DATE - 20, CURRENT_DATE - 21, 'INV-APX-8801', 'Initial Q4 wireless charging and audio stock-up.', NOW() - INTERVAL '25 days'),
  (2, 'PO-2026-0002', 2, 1, 'Received', 43450.00, CURRENT_DATE - 15, CURRENT_DATE - 15, 'INV-MTR-4410', 'Standard hub and HDMI replenishment.', NOW() - INTERVAL '20 days'),
  (3, 'PO-2026-0003', 3, 1, 'Received', 26900.00, CURRENT_DATE - 12, CURRENT_DATE - 10, 'INV-PRC-3022', 'Protective accessories batch (2-day courier delay).', NOW() - INTERVAL '18 days'),
  (4, 'PO-2026-0004', 1, 1, 'Received', 45650.00, CURRENT_DATE - 7, CURRENT_DATE - 8, 'INV-APX-8914', 'Keyboard and GaN charger restock.', NOW() - INTERVAL '14 days'),
  (5, 'PO-2026-0005', 2, 1, 'Shipped', 28600.00, CURRENT_DATE + 1, NULL, 'INV-MTR-4590', 'Priority replenishment for out-of-stock power banks.', NOW() - INTERVAL '3 days'),
  (6, 'PO-2026-0006', 1, 1, 'Accepted', 22250.00, CURRENT_DATE + 4, NULL, NULL, 'Restock GaN dual-port chargers ahead of weekend promo.', NOW() - INTERVAL '2 days'),
  (7, 'PO-2026-0007', 3, 1, 'Pending', 25400.00, NULL, NULL, NULL, 'Urgent aramid case replenishment + mouse buffer.', NOW() - INTERVAL '1 day'),
  (8, 'PO-2026-0008', 3, 1, 'Declined', 21600.00, NULL, NULL, NULL, 'Out of stock on matte carbon batch until next month.', NOW() - INTERVAL '9 days');

-- 5. PO Line Items
INSERT INTO po_items (po_id, product_id, quantity, unit_cost, subtotal) VALUES
  (1, 3, 30, 620.00, 18600.00),
  (1, 10, 20, 1650.00, 33000.00),
  (2, 5, 25, 1180.00, 29500.00),
  (2, 6, 45, 310.00, 13950.00),
  (3, 8, 60, 195.00, 11700.00),
  (3, 9, 20, 760.00, 15200.00),
  (4, 11, 15, 2450.00, 36750.00),
  (4, 1, 10, 890.00, 8900.00),
  (5, 2, 20, 1250.00, 25000.00),
  (5, 4, 15, 240.00, 3600.00),
  (6, 1, 25, 890.00, 22250.00),
  (7, 7, 30, 540.00, 16200.00),
  (7, 12, 10, 920.00, 9200.00),
  (8, 7, 40, 540.00, 21600.00);

-- 6. Stock Movements (net sums reconcile 100% with products.current_stock)
INSERT INTO stock_movements (product_id, movement_type, quantity_change, reference_code, created_at) VALUES
  -- Opening balances for items without prior received POs in this cycle
  (2, 'SUPPLIER_IN', 5, 'OPENING-2026', NOW() - INTERVAL '30 days'),
  (4, 'SUPPLIER_IN', 20, 'OPENING-2026', NOW() - INTERVAL '30 days'),
  (7, 'SUPPLIER_IN', 15, 'OPENING-2026', NOW() - INTERVAL '30 days'),
  (12, 'SUPPLIER_IN', 30, 'OPENING-2026', NOW() - INTERVAL '30 days'),
  -- Received PO inflows
  (3, 'SUPPLIER_IN', 30, 'PO-2026-0001', NOW() - INTERVAL '21 days'),
  (10, 'SUPPLIER_IN', 20, 'PO-2026-0001', NOW() - INTERVAL '21 days'),
  (5, 'SUPPLIER_IN', 25, 'PO-2026-0002', NOW() - INTERVAL '15 days'),
  (6, 'SUPPLIER_IN', 45, 'PO-2026-0002', NOW() - INTERVAL '15 days'),
  (8, 'SUPPLIER_IN', 60, 'PO-2026-0003', NOW() - INTERVAL '10 days'),
  (9, 'SUPPLIER_IN', 20, 'PO-2026-0003', NOW() - INTERVAL '10 days'),
  (11, 'SUPPLIER_IN', 15, 'PO-2026-0004', NOW() - INTERVAL '8 days'),
  (1, 'SUPPLIER_IN', 10, 'PO-2026-0004', NOW() - INTERVAL '8 days'),
  -- E-Commerce order outflows
  (2, 'ECOMMERCE_OUT', -5, 'ORD-2026-091', NOW() - INTERVAL '12 days'),
  (4, 'ECOMMERCE_OUT', -8, 'ORD-2026-092', NOW() - INTERVAL '9 days'),
  (7, 'ECOMMERCE_OUT', -7, 'ORD-2026-093', NOW() - INTERVAL '6 days'),
  (12, 'ECOMMERCE_OUT', -5, 'ORD-2026-094', NOW() - INTERVAL '6 days'),
  (3, 'ECOMMERCE_OUT', -2, 'ORD-2026-098', NOW() - INTERVAL '5 days'),
  (10, 'ECOMMERCE_OUT', -2, 'ORD-2026-099', NOW() - INTERVAL '5 days'),
  (5, 'ECOMMERCE_OUT', -3, 'ORD-2026-100', NOW() - INTERVAL '4 days'),
  (6, 'ECOMMERCE_OUT', -5, 'ORD-2026-101', NOW() - INTERVAL '4 days'),
  (8, 'ECOMMERCE_OUT', -5, 'ORD-2026-102', NOW() - INTERVAL '3 days'),
  (9, 'ECOMMERCE_OUT', -1, 'ORD-2026-103', NOW() - INTERVAL '3 days'),
  (11, 'ECOMMERCE_OUT', -1, 'ORD-2026-104', NOW() - INTERVAL '2 days'),
  (1, 'ECOMMERCE_OUT', -4, 'ORD-2026-105', NOW() - INTERVAL '1 day');

-- Sync SERIAL sequences to MAX(id)
SELECT setval(pg_get_serial_sequence('users', 'user_id'), (SELECT COALESCE(MAX(user_id), 1) FROM users));
SELECT setval(pg_get_serial_sequence('suppliers', 'supplier_id'), (SELECT COALESCE(MAX(supplier_id), 1) FROM suppliers));
SELECT setval(pg_get_serial_sequence('products', 'product_id'), (SELECT COALESCE(MAX(product_id), 1) FROM products));
SELECT setval(pg_get_serial_sequence('purchase_orders', 'po_id'), (SELECT COALESCE(MAX(po_id), 1) FROM purchase_orders));
SELECT setval(pg_get_serial_sequence('po_items', 'po_item_id'), (SELECT COALESCE(MAX(po_item_id), 1) FROM po_items));
SELECT setval(pg_get_serial_sequence('stock_movements', 'movement_id'), (SELECT COALESCE(MAX(movement_id), 1) FROM stock_movements));

COMMIT;
