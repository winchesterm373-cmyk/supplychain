'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowCircleDown,
  ArrowUpRight,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Trash,
  X,
} from '@phosphor-icons/react';
import { formatPHP, getStockStatus, getStockStatusClass } from '@/lib/format';

export interface ProductRow {
  product_id: number;
  supplier_id: number;
  sku: string;
  product_name: string;
  category: string;
  unit_cost: number;
  current_stock: number;
  reorder_level: number;
  suppliers: { supplier_id: number; company_name: string; status: string } | null;
}

export interface SupplierOption {
  supplier_id: number;
  company_name: string;
  status: string;
}

interface InventoryManagerProps {
  initialProducts: ProductRow[];
  suppliers: SupplierOption[];
}

interface ProductFormState {
  supplier_id: string;
  sku: string;
  product_name: string;
  category: string;
  unit_cost: string;
  current_stock: string;
  reorder_level: string;
}

const EMPTY_FORM: ProductFormState = {
  supplier_id: '',
  sku: '',
  product_name: '',
  category: '',
  unit_cost: '',
  current_stock: '0',
  reorder_level: '10',
};

export default function InventoryManager({ initialProducts, suppliers }: InventoryManagerProps) {
  const router = useRouter();
  const [products, setProducts] = useState<ProductRow[]>(initialProducts);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [bannerError, setBannerError] = useState('');
  const [bannerSuccess, setBannerSuccess] = useState('');

  // Add / Edit Product modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Stock-Out modal
  const [stockoutOpen, setStockoutOpen] = useState(false);
  const [stockoutProductId, setStockoutProductId] = useState('');
  const [stockoutQty, setStockoutQty] = useState('1');
  const [stockoutRef, setStockoutRef] = useState('');
  const [stockoutError, setStockoutError] = useState('');
  const [savingStockout, setSavingStockout] = useState(false);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
      const matchesSearch =
        !q ||
        p.sku.toLowerCase().includes(q) ||
        p.product_name.toLowerCase().includes(q) ||
        (p.suppliers?.company_name ?? '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, search, categoryFilter]);

  function openAddModal() {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      supplier_id: suppliers[0] ? String(suppliers[0].supplier_id) : '',
    });
    setFormError('');
    setProductModalOpen(true);
  }

  function openEditModal(p: ProductRow) {
    setEditingId(p.product_id);
    setForm({
      supplier_id: String(p.supplier_id),
      sku: p.sku,
      product_name: p.product_name,
      category: p.category,
      unit_cost: String(p.unit_cost),
      current_stock: String(p.current_stock),
      reorder_level: String(p.reorder_level),
    });
    setFormError('');
    setProductModalOpen(true);
  }

  function openStockoutModal(presetProduct?: ProductRow) {
    const target = presetProduct || products.find((p) => p.current_stock > 0) || products[0];
    setStockoutProductId(target ? String(target.product_id) : '');
    setStockoutQty('1');
    setStockoutRef('');
    setStockoutError('');
    setStockoutOpen(true);
  }

  async function refreshProducts() {
    const res = await fetch('/api/admin/products', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products);
    }
    router.refresh();
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    setFormError('');

    const supplierId = Number(form.supplier_id);
    const unitCost = Number(form.unit_cost);
    const currentStock = Number(form.current_stock);
    const reorderLevel = Number(form.reorder_level);

    if (!supplierId || !form.sku.trim() || !form.product_name.trim() || !form.category.trim()) {
      setFormError('Supplier, SKU, Product Name, and Category are required.');
      return;
    }
    if (!Number.isFinite(unitCost) || unitCost <= 0) {
      setFormError('Unit cost must be greater than 0.');
      return;
    }
    if (!Number.isInteger(currentStock) || currentStock < 0 || !Number.isInteger(reorderLevel) || reorderLevel < 0) {
      setFormError('Stock and reorder level must be non-negative whole numbers.');
      return;
    }

    setSavingProduct(true);
    try {
      const url = editingId ? `/api/admin/products/${editingId}` : '/api/admin/products';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplier_id: supplierId,
          sku: form.sku.trim(),
          product_name: form.product_name.trim(),
          category: form.category.trim(),
          unit_cost: unitCost,
          current_stock: currentStock,
          reorder_level: reorderLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Failed to save product.');
        setSavingProduct(false);
        return;
      }

      setProductModalOpen(false);
      setBannerError('');
      setBannerSuccess(editingId ? 'Product updated.' : 'Product added to catalog.');
      await refreshProducts();
    } catch {
      setFormError('Network error while saving product.');
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleDeleteProduct(p: ProductRow) {
    setBannerError('');
    setBannerSuccess('');
    if (!window.confirm(`Delete product "${p.sku} — ${p.product_name}"?`)) return;

    const res = await fetch(`/api/admin/products/${p.product_id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setBannerError(data.error || 'Unable to delete product.');
      return;
    }
    setBannerSuccess(`Deleted ${p.sku}.`);
    await refreshProducts();
  }

  async function handleStockoutSubmit(e: FormEvent) {
    e.preventDefault();
    setStockoutError('');

    const pid = Number(stockoutProductId);
    const qty = Number(stockoutQty);
    const selected = products.find((p) => p.product_id === pid);

    if (!selected) {
      setStockoutError('Please select a product.');
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      setStockoutError('Quantity sold must be a positive whole number.');
      return;
    }
    if (qty > selected.current_stock) {
      setStockoutError(
        `Insufficient stock: requested ${qty}, available ${selected.current_stock}.`,
      );
      return;
    }
    if (!stockoutRef.trim()) {
      setStockoutError('Order reference code is required (e.g., ORD-2026-201).');
      return;
    }

    setSavingStockout(true);
    try {
      const res = await fetch('/api/admin/stockout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: pid,
          quantity: qty,
          reference_code: stockoutRef.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStockoutError(data.error || 'Failed to log stock-out.');
        setSavingStockout(false);
        return;
      }

      setStockoutOpen(false);
      setBannerError('');
      setBannerSuccess(
        `Logged E-Commerce order ${stockoutRef.trim()} (-${qty} units of ${selected.sku}).`,
      );
      await refreshProducts();
    } catch {
      setStockoutError('Network error while logging stock-out.');
    } finally {
      setSavingStockout(false);
    }
  }

  const selectedStockoutProduct = products.find((p) => String(p.product_id) === stockoutProductId);

  return (
    <div>
      <div className="page-header reveal">
        <div>
          <span className="eyebrow-pill">Catalog &amp; Outbound Control</span>
          <h1 className="page-title">Inventory &amp; Stock-Out Monitor</h1>
          <p className="page-subtitle">
            Manage product SKUs, reorder thresholds, and log outbound e-commerce order deductions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={() => openStockoutModal()} className="btn btn-secondary">
            <ArrowCircleDown size={17} weight="light" />
            Log E-Commerce Order (Stock-Out)
          </button>
          <button type="button" onClick={openAddModal} className="btn btn-primary btn-pill-nest group">
            <span>Add Product</span>
            <span className="btn-icon-nest">
              <Plus size={14} weight="light" />
            </span>
          </button>
        </div>
      </div>

      {bannerError && (
        <div className="alert alert-error mb-4 reveal" role="alert">
          {bannerError}
        </div>
      )}
      {bannerSuccess && (
        <div className="alert alert-success mb-4 reveal" role="status">
          {bannerSuccess}
        </div>
      )}

      <div className="bezel-card reveal stagger-1">
        <div className="bezel-core">
          <div className="card-header">
            <div className="filter-bar w-full">
              <div className="relative flex-1 min-w-[220px]">
                <MagnifyingGlass
                  size={16}
                  weight="light"
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  name="inventorySearch"
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: 36 }}
                  placeholder="Search SKU, product name, or supplier..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                name="categoryFilter"
                aria-label="Filter by category"
                className="form-select"
                style={{ width: 'auto', minWidth: 195 }}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product Name</th>
                  <th>Category</th>
                  <th>Supplier</th>
                  <th className="text-right">Unit Cost</th>
                  <th className="text-right">Stock</th>
                  <th className="text-right">Reorder At</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
                      No matching products found.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const status = getStockStatus(p.current_stock, p.reorder_level);
                    return (
                      <tr key={p.product_id}>
                        <td className="mono font-semibold">{p.sku}</td>
                        <td className="font-medium">{p.product_name}</td>
                        <td>{p.category}</td>
                        <td>{p.suppliers?.company_name ?? '—'}</td>
                        <td className="text-right">{formatPHP(p.unit_cost)}</td>
                        <td className="text-right font-semibold">{p.current_stock}</td>
                        <td className="text-right">{p.reorder_level}</td>
                        <td>
                          <span className={getStockStatusClass(status)}>{status}</span>
                        </td>
                        <td className="text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openStockoutModal(p)}
                              className="btn btn-secondary btn-sm"
                              title="Log Stock-Out"
                              disabled={p.current_stock <= 0}
                            >
                              Stock-Out
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="btn btn-secondary btn-sm"
                              aria-label={`Edit ${p.sku}`}
                            >
                              <PencilSimple size={15} weight="light" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p)}
                              className="btn btn-danger-outline btn-sm"
                              aria-label={`Delete ${p.sku}`}
                            >
                              <Trash size={15} weight="light" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="product-modal-title">
          <div className="modal-panel">
            <div className="modal-core">
              <div className="card-header">
                <h2 id="product-modal-title" className="card-title">
                  {editingId ? 'Edit Product' : 'Add New Product'}
                </h2>
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="btn btn-secondary btn-sm"
                  aria-label="Close modal"
                >
                  <X size={15} weight="light" />
                </button>
              </div>
              <form onSubmit={handleSaveProduct} className="card-body flex flex-col gap-4" noValidate>
                {formError && <div className="alert alert-error">{formError}</div>}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label" htmlFor="prod-sku">
                      SKU
                    </label>
                    <input
                      id="prod-sku"
                      name="sku"
                      className="form-input mono"
                      value={form.sku}
                      onChange={(e) => setForm({ ...form, sku: e.target.value })}
                      placeholder="NG-PWR-109"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="prod-category">
                      Category
                    </label>
                    <input
                      id="prod-category"
                      name="category"
                      className="form-input"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      placeholder="Charging & Power"
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="prod-name">
                    Product Name
                  </label>
                  <input
                    id="prod-name"
                    name="product_name"
                    className="form-input"
                    value={form.product_name}
                    onChange={(e) => setForm({ ...form, product_name: e.target.value })}
                    placeholder="100W GaN Fast Charger"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="prod-supplier">
                    Assigned Supplier
                  </label>
                  <select
                    id="prod-supplier"
                    name="supplier_id"
                    className="form-select"
                    value={form.supplier_id}
                    onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
                    required
                  >
                    <option value="">Select supplier...</option>
                    {suppliers.map((s) => (
                      <option key={s.supplier_id} value={s.supplier_id}>
                        {s.company_name} ({s.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="form-group">
                    <label className="form-label" htmlFor="prod-cost">
                      Unit Cost (₱)
                    </label>
                    <input
                      id="prod-cost"
                      name="unit_cost"
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="form-input"
                      value={form.unit_cost}
                      onChange={(e) => setForm({ ...form, unit_cost: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="prod-stock">
                      Current Stock
                    </label>
                    <input
                      id="prod-stock"
                      name="current_stock"
                      type="number"
                      min="0"
                      step="1"
                      className="form-input"
                      value={form.current_stock}
                      onChange={(e) => setForm({ ...form, current_stock: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="prod-reorder">
                      Reorder Level
                    </label>
                    <input
                      id="prod-reorder"
                      name="reorder_level"
                      type="number"
                      min="0"
                      step="1"
                      className="form-input"
                      value={form.reorder_level}
                      onChange={(e) => setForm({ ...form, reorder_level: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setProductModalOpen(false)}
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={savingProduct} className="btn btn-primary btn-pill-nest group">
                    <span>{savingProduct ? 'Saving...' : editingId ? 'Save Changes' : 'Create Product'}</span>
                    <span className="btn-icon-nest">
                      <ArrowUpRight size={14} weight="light" />
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Stock-Out Modal */}
      {stockoutOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="stockout-modal-title">
          <div className="modal-panel">
            <div className="modal-core">
              <div className="card-header">
                <h2 id="stockout-modal-title" className="card-title">
                  Log E-Commerce Order (Stock-Out)
                </h2>
                <button
                  type="button"
                  onClick={() => setStockoutOpen(false)}
                  className="btn btn-secondary btn-sm"
                  aria-label="Close modal"
                >
                  <X size={15} weight="light" />
                </button>
              </div>
              <form onSubmit={handleStockoutSubmit} className="card-body flex flex-col gap-4" noValidate>
                {stockoutError && <div className="alert alert-error">{stockoutError}</div>}

                <div className="form-group">
                  <label className="form-label" htmlFor="so-product">
                    Product SKU
                  </label>
                  <select
                    id="so-product"
                    name="product_id"
                    className="form-select"
                    value={stockoutProductId}
                    onChange={(e) => setStockoutProductId(e.target.value)}
                    required
                  >
                    <option value="">Select product...</option>
                    {products.map((p) => (
                      <option key={p.product_id} value={p.product_id}>
                        {p.sku} — {p.product_name} (Available: {p.current_stock})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedStockoutProduct && (
                  <div
                    className="text-xs px-3.5 py-2.5 rounded-xl"
                    style={{ background: 'var(--bg-subtle)', boxShadow: 'inset 0 0 0 1px var(--hairline)' }}
                  >
                    Available stock: <strong>{selectedStockoutProduct.current_stock}</strong> units | Reorder
                    threshold: <strong>{selectedStockoutProduct.reorder_level}</strong>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label" htmlFor="so-qty">
                      Quantity Sold
                    </label>
                    <input
                      id="so-qty"
                      name="quantity"
                      type="number"
                      min="1"
                      step="1"
                      className="form-input"
                      value={stockoutQty}
                      onChange={(e) => setStockoutQty(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="so-ref">
                      Order Reference Code
                    </label>
                    <input
                      id="so-ref"
                      name="reference_code"
                      className="form-input mono"
                      value={stockoutRef}
                      onChange={(e) => setStockoutRef(e.target.value)}
                      placeholder="ORD-2026-201"
                      required
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setStockoutOpen(false)}
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={savingStockout} className="btn btn-primary btn-pill-nest group">
                    <span>{savingStockout ? 'Deducting...' : 'Confirm Stock-Out'}</span>
                    <span className="btn-icon-nest">
                      <ArrowUpRight size={14} weight="light" />
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
