-- StockSync B2B Database Schema
-- Normalized 6-table PostgreSQL schema with strict constraints, RLS, and atomic RPCs.

SET search_path TO public, extensions;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Private config schema for trusted server header verification when using anon/publishable keys
CREATE SCHEMA IF NOT EXISTS private;

CREATE TABLE IF NOT EXISTS private.app_config (
  config_key TEXT PRIMARY KEY,
  config_value TEXT NOT NULL
);

CREATE OR REPLACE FUNCTION private.is_trusted_server()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  jwt_role TEXT;
  expected_secret TEXT;
  provided_secret TEXT;
BEGIN
  jwt_role := COALESCE(
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );

  IF jwt_role = 'service_role' OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN TRUE;
  END IF;

  SELECT config_value INTO expected_secret
  FROM private.app_config
  WHERE config_key = 'app_db_secret';

  IF expected_secret IS NULL OR expected_secret = '' THEN
    RETURN FALSE;
  END IF;

  provided_secret := COALESCE(
    NULLIF(current_setting('request.headers', true), '')::jsonb ->> 'x-stocksync-key',
    ''
  );

  RETURN provided_secret = expected_secret;
END;
$$;

-- 1. users
CREATE TABLE IF NOT EXISTS users (
  user_id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) > 0),
  email TEXT NOT NULL UNIQUE CHECK (char_length(trim(email)) > 0),
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'supplier')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. suppliers
CREATE TABLE IF NOT EXISTS suppliers (
  supplier_id SERIAL PRIMARY KEY,
  user_id INT NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE RESTRICT,
  company_name TEXT NOT NULL CHECK (char_length(trim(company_name)) > 0),
  contact_person TEXT NOT NULL CHECK (char_length(trim(contact_person)) > 0),
  phone TEXT NOT NULL CHECK (char_length(trim(phone)) > 0),
  address TEXT NOT NULL CHECK (char_length(trim(address)) > 0),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive'))
);

-- 3. products
CREATE TABLE IF NOT EXISTS products (
  product_id SERIAL PRIMARY KEY,
  supplier_id INT NOT NULL REFERENCES suppliers(supplier_id) ON DELETE RESTRICT,
  sku TEXT NOT NULL UNIQUE CHECK (char_length(trim(sku)) > 0),
  product_name TEXT NOT NULL CHECK (char_length(trim(product_name)) > 0),
  category TEXT NOT NULL CHECK (char_length(trim(category)) > 0),
  unit_cost NUMERIC(10, 2) NOT NULL CHECK (unit_cost > 0),
  current_stock INT NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  reorder_level INT NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. purchase_orders
CREATE TABLE IF NOT EXISTS purchase_orders (
  po_id SERIAL PRIMARY KEY,
  po_number TEXT NOT NULL UNIQUE,
  supplier_id INT NOT NULL REFERENCES suppliers(supplier_id) ON DELETE RESTRICT,
  created_by INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('Pending', 'Accepted', 'Declined', 'Shipped', 'Received', 'Cancelled')),
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  expected_delivery_date DATE NULL,
  received_date DATE NULL,
  invoice_ref TEXT NULL,
  remarks TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. po_items
CREATE TABLE IF NOT EXISTS po_items (
  po_item_id SERIAL PRIMARY KEY,
  po_id INT NOT NULL REFERENCES purchase_orders(po_id) ON DELETE CASCADE,
  product_id INT NOT NULL REFERENCES products(product_id) ON DELETE RESTRICT,
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_cost NUMERIC(10, 2) NOT NULL CHECK (unit_cost > 0),
  subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal > 0)
);

-- 6. stock_movements
CREATE TABLE IF NOT EXISTS stock_movements (
  movement_id SERIAL PRIMARY KEY,
  product_id INT NOT NULL REFERENCES products(product_id) ON DELETE RESTRICT,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('ECOMMERCE_OUT', 'SUPPLIER_IN')),
  quantity_change INT NOT NULL,
  reference_code TEXT NOT NULL CHECK (char_length(trim(reference_code)) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Useful indexes
CREATE INDEX IF NOT EXISTS idx_products_supplier ON products(supplier_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_po_supplier ON purchase_orders(supplier_id);
CREATE INDEX IF NOT EXISTS idx_po_status ON purchase_orders(status);
CREATE INDEX IF NOT EXISTS idx_po_items_po ON po_items(po_id);
CREATE INDEX IF NOT EXISTS idx_po_items_product ON po_items(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_created ON stock_movements(created_at DESC);

-- Enable Row Level Security on all tables
ALTER TABLE private.app_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE po_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS trusted_server_users ON users;
CREATE POLICY trusted_server_users ON users FOR ALL USING (private.is_trusted_server()) WITH CHECK (private.is_trusted_server());

DROP POLICY IF EXISTS trusted_server_suppliers ON suppliers;
CREATE POLICY trusted_server_suppliers ON suppliers FOR ALL USING (private.is_trusted_server()) WITH CHECK (private.is_trusted_server());

DROP POLICY IF EXISTS trusted_server_products ON products;
CREATE POLICY trusted_server_products ON products FOR ALL USING (private.is_trusted_server()) WITH CHECK (private.is_trusted_server());

DROP POLICY IF EXISTS trusted_server_purchase_orders ON purchase_orders;
CREATE POLICY trusted_server_purchase_orders ON purchase_orders FOR ALL USING (private.is_trusted_server()) WITH CHECK (private.is_trusted_server());

DROP POLICY IF EXISTS trusted_server_po_items ON po_items;
CREATE POLICY trusted_server_po_items ON po_items FOR ALL USING (private.is_trusted_server()) WITH CHECK (private.is_trusted_server());

DROP POLICY IF EXISTS trusted_server_stock_movements ON stock_movements;
CREATE POLICY trusted_server_stock_movements ON stock_movements FOR ALL USING (private.is_trusted_server()) WITH CHECK (private.is_trusted_server());

-- Atomic RPC: Create Supplier with Linked User Account
CREATE OR REPLACE FUNCTION create_supplier_with_user(
  p_full_name TEXT,
  p_email TEXT,
  p_password_hash TEXT,
  p_company_name TEXT,
  p_contact_person TEXT,
  p_phone TEXT,
  p_address TEXT,
  p_status TEXT DEFAULT 'Active'
)
RETURNS TABLE(supplier_id INT, user_id INT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_user_id INT;
  v_supplier_id INT;
BEGIN
  IF NOT private.is_trusted_server() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  INSERT INTO users (full_name, email, password_hash, role)
  VALUES (trim(p_full_name), lower(trim(p_email)), p_password_hash, 'supplier')
  RETURNING users.user_id INTO v_user_id;

  INSERT INTO suppliers (user_id, company_name, contact_person, phone, address, status)
  VALUES (v_user_id, trim(p_company_name), trim(p_contact_person), trim(p_phone), trim(p_address), COALESCE(p_status, 'Active'))
  RETURNING suppliers.supplier_id INTO v_supplier_id;

  RETURN QUERY SELECT v_supplier_id, v_user_id;
END;
$$;

-- Atomic RPC: Create Purchase Order + Line Items + Sequential PO Number
CREATE OR REPLACE FUNCTION create_purchase_order(
  p_supplier_id INT,
  p_created_by INT,
  p_remarks TEXT,
  p_items JSONB
)
RETURNS TABLE(po_id INT, po_number TEXT, total_amount NUMERIC)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_supplier_status TEXT;
  v_year TEXT;
  v_next_seq INT;
  v_po_number TEXT;
  v_po_id INT;
  v_total NUMERIC(12, 2) := 0;
  v_item JSONB;
  v_product_id INT;
  v_product_supplier INT;
  v_qty INT;
  v_unit_cost NUMERIC(10, 2);
  v_subtotal NUMERIC(12, 2);
BEGIN
  IF NOT private.is_trusted_server() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT status INTO v_supplier_status
  FROM suppliers
  WHERE suppliers.supplier_id = p_supplier_id;

  IF v_supplier_status IS NULL THEN
    RAISE EXCEPTION 'Supplier not found';
  END IF;

  IF v_supplier_status <> 'Active' THEN
    RAISE EXCEPTION 'Cannot create a Purchase Order for an Inactive supplier';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'At least one line item is required';
  END IF;

  -- Serialize PO number generation for the current year
  PERFORM pg_advisory_xact_lock(9042026);
  v_year := to_char(CURRENT_DATE, 'YYYY');

  SELECT COALESCE(
    MAX(
      CASE
        WHEN purchase_orders.po_number ~ ('^PO-' || v_year || '-[0-9]+$')
        THEN split_part(purchase_orders.po_number, '-', 3)::INT
        ELSE 0
      END
    ),
    0
  ) + 1
  INTO v_next_seq
  FROM purchase_orders;

  v_po_number := 'PO-' || v_year || '-' || lpad(v_next_seq::TEXT, 4, '0');

  INSERT INTO purchase_orders (po_number, supplier_id, created_by, status, total_amount, remarks)
  VALUES (v_po_number, p_supplier_id, p_created_by, 'Pending', 0, NULLIF(trim(COALESCE(p_remarks, '')), ''))
  RETURNING purchase_orders.po_id INTO v_po_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_product_id := (v_item ->> 'product_id')::INT;
    v_qty := (v_item ->> 'quantity')::INT;
    v_unit_cost := (v_item ->> 'unit_cost')::NUMERIC(10, 2);

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Line item quantity must be greater than 0';
    END IF;
    IF v_unit_cost IS NULL OR v_unit_cost <= 0 THEN
      RAISE EXCEPTION 'Line item unit cost must be greater than 0';
    END IF;

    SELECT supplier_id INTO v_product_supplier
    FROM products
    WHERE products.product_id = v_product_id;

    IF v_product_supplier IS NULL THEN
      RAISE EXCEPTION 'Selected product does not exist';
    END IF;

    IF v_product_supplier <> p_supplier_id THEN
      RAISE EXCEPTION 'All PO items must belong to the selected supplier';
    END IF;

    v_subtotal := round(v_qty * v_unit_cost, 2);
    v_total := v_total + v_subtotal;

    INSERT INTO po_items (po_id, product_id, quantity, unit_cost, subtotal)
    VALUES (v_po_id, v_product_id, v_qty, v_unit_cost, v_subtotal);
  END LOOP;

  UPDATE purchase_orders
  SET total_amount = v_total
  WHERE purchase_orders.po_id = v_po_id;

  RETURN QUERY SELECT v_po_id, v_po_number, v_total;
END;
$$;

-- Atomic RPC: Receive Shipped Purchase Order
CREATE OR REPLACE FUNCTION receive_purchase_order(p_po_id INT)
RETURNS TABLE(po_id INT, po_number TEXT, received_date DATE, items_received INT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_po RECORD;
  v_item RECORD;
  v_count INT := 0;
BEGIN
  IF NOT private.is_trusted_server() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT purchase_orders.po_id, purchase_orders.po_number, purchase_orders.status
  INTO v_po
  FROM purchase_orders
  WHERE purchase_orders.po_id = p_po_id
  FOR UPDATE;

  IF v_po.po_id IS NULL THEN
    RAISE EXCEPTION 'Purchase order not found';
  END IF;

  IF v_po.status <> 'Shipped' THEN
    RAISE EXCEPTION 'Only Shipped purchase orders can be marked as Received (current status: %)', v_po.status;
  END IF;

  UPDATE purchase_orders
  SET status = 'Received',
      received_date = CURRENT_DATE
  WHERE purchase_orders.po_id = p_po_id;

  FOR v_item IN
    SELECT pi.product_id, pi.quantity
    FROM po_items pi
    WHERE pi.po_id = p_po_id
    ORDER BY pi.po_item_id
  LOOP
    UPDATE products
    SET current_stock = current_stock + v_item.quantity,
        updated_at = NOW()
    WHERE products.product_id = v_item.product_id;

    INSERT INTO stock_movements (product_id, movement_type, quantity_change, reference_code)
    VALUES (v_item.product_id, 'SUPPLIER_IN', v_item.quantity, v_po.po_number);

    v_count := v_count + 1;
  END LOOP;

  RETURN QUERY SELECT v_po.po_id, v_po.po_number, CURRENT_DATE, v_count;
END;
$$;

-- Atomic RPC: Log E-Commerce Order Stock-Out
CREATE OR REPLACE FUNCTION log_ecommerce_stockout(
  p_product_id INT,
  p_quantity INT,
  p_reference_code TEXT
)
RETURNS TABLE(product_id INT, new_stock INT, movement_id INT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_current_stock INT;
  v_new_stock INT;
  v_movement_id INT;
  v_ref TEXT;
BEGIN
  IF NOT private.is_trusted_server() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  v_ref := trim(COALESCE(p_reference_code, ''));
  IF v_ref = '' THEN
    RAISE EXCEPTION 'Order reference code is required';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity sold must be greater than 0';
  END IF;

  SELECT products.current_stock INTO v_current_stock
  FROM products
  WHERE products.product_id = p_product_id
  FOR UPDATE;

  IF v_current_stock IS NULL THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  IF p_quantity > v_current_stock THEN
    RAISE EXCEPTION 'Insufficient stock: requested %, available %', p_quantity, v_current_stock;
  END IF;

  v_new_stock := v_current_stock - p_quantity;

  UPDATE products
  SET current_stock = v_new_stock,
      updated_at = NOW()
  WHERE products.product_id = p_product_id;

  INSERT INTO stock_movements (product_id, movement_type, quantity_change, reference_code)
  VALUES (p_product_id, 'ECOMMERCE_OUT', -p_quantity, v_ref)
  RETURNING stock_movements.movement_id INTO v_movement_id;

  RETURN QUERY SELECT p_product_id, v_new_stock, v_movement_id;
END;
$$;
