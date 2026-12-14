'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, PencilSimple, Plus, Trash, X } from '@phosphor-icons/react';

export interface SupplierRow {
  supplier_id: number;
  user_id: number;
  company_name: string;
  contact_person: string;
  phone: string;
  address: string;
  status: 'Active' | 'Inactive';
  users: { user_id: number; full_name: string; email: string } | null;
}

interface SupplierFormState {
  company_name: string;
  contact_person: string;
  phone: string;
  address: string;
  status: 'Active' | 'Inactive';
  email: string;
  password: string;
}

const EMPTY_FORM: SupplierFormState = {
  company_name: '',
  contact_person: '',
  phone: '',
  address: '',
  status: 'Active',
  email: '',
  password: '',
};

export default function SuppliersManager({ initialSuppliers }: { initialSuppliers: SupplierRow[] }) {
  const router = useRouter();
  const [suppliers, setSuppliers] = useState<SupplierRow[]>(initialSuppliers);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<SupplierFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [bannerError, setBannerError] = useState('');
  const [bannerSuccess, setBannerSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  function openAddModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(s: SupplierRow) {
    setEditingId(s.supplier_id);
    setForm({
      company_name: s.company_name,
      contact_person: s.contact_person,
      phone: s.phone,
      address: s.address,
      status: s.status,
      email: s.users?.email ?? '',
      password: '',
    });
    setFormError('');
    setModalOpen(true);
  }

  async function refreshSuppliers() {
    const res = await fetch('/api/admin/suppliers', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setSuppliers(data.suppliers);
    }
    router.refresh();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!form.company_name.trim() || !form.contact_person.trim() || !form.phone.trim() || !form.address.trim()) {
      setFormError('Company name, contact person, phone, and address are required.');
      return;
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError('Please provide a valid login email address.');
      return;
    }
    if (!editingId && form.password.length < 8) {
      setFormError('Portal password must be at least 8 characters.');
      return;
    }

    setSaving(true);
    try {
      const url = editingId ? `/api/admin/suppliers/${editingId}` : '/api/admin/suppliers';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company_name: form.company_name.trim(),
          contact_person: form.contact_person.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          status: form.status,
          email: form.email.trim(),
          ...(editingId ? {} : { password: form.password }),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Failed to save supplier.');
        setSaving(false);
        return;
      }

      setModalOpen(false);
      setBannerError('');
      setBannerSuccess(editingId ? 'Supplier profile updated.' : 'Supplier and portal account created.');
      await refreshSuppliers();
    } catch {
      setFormError('Network error while saving supplier.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(s: SupplierRow) {
    setBannerError('');
    setBannerSuccess('');
    if (!window.confirm(`Delete supplier "${s.company_name}" and its login account?`)) return;

    const res = await fetch(`/api/admin/suppliers/${s.supplier_id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setBannerError(data.error || 'Unable to delete supplier.');
      return;
    }
    setBannerSuccess(`Deleted supplier "${s.company_name}".`);
    await refreshSuppliers();
  }

  return (
    <div>
      <div className="page-header reveal">
        <div>
          <span className="eyebrow-pill">Vendor Network</span>
          <h1 className="page-title">Suppliers Directory</h1>
          <p className="page-subtitle">
            Manage B2B vendor profiles, status, and linked supplier portal accounts.
          </p>
        </div>
        <button type="button" onClick={openAddModal} className="btn btn-primary btn-pill-nest group">
          <span>Add Supplier</span>
          <span className="btn-icon-nest">
            <Plus size={14} weight="light" />
          </span>
        </button>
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
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Company Name</th>
                  <th>Contact Person</th>
                  <th>Portal Email</th>
                  <th>Phone</th>
                  <th>Address</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
                      No suppliers configured yet.
                    </td>
                  </tr>
                ) : (
                  suppliers.map((s) => (
                    <tr key={s.supplier_id}>
                      <td className="font-semibold">{s.company_name}</td>
                      <td>{s.contact_person}</td>
                      <td className="mono text-xs">{s.users?.email ?? '—'}</td>
                      <td>{s.phone}</td>
                      <td className="max-w-xs">{s.address}</td>
                      <td>
                        <span className={s.status === 'Active' ? 'badge badge-success' : 'badge badge-neutral'}>
                          {s.status}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            className="btn btn-secondary btn-sm"
                            aria-label={`Edit ${s.company_name}`}
                          >
                            <PencilSimple size={15} weight="light" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(s)}
                            className="btn btn-danger-outline btn-sm"
                            aria-label={`Delete ${s.company_name}`}
                          >
                            <Trash size={15} weight="light" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="supplier-modal-title">
          <div className="modal-panel">
            <div className="modal-core">
              <div className="card-header">
                <h2 id="supplier-modal-title" className="card-title">
                  {editingId ? 'Edit Supplier Profile' : 'Add Supplier & Portal Account'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn btn-secondary btn-sm"
                  aria-label="Close modal"
                >
                  <X size={15} weight="light" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="card-body flex flex-col gap-4" noValidate>
                {formError && <div className="alert alert-error">{formError}</div>}

                <div className="form-group">
                  <label className="form-label" htmlFor="sup-company">
                    Company Name
                  </label>
                  <input
                    id="sup-company"
                    name="company_name"
                    className="form-input"
                    value={form.company_name}
                    onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label" htmlFor="sup-contact">
                      Contact Person
                    </label>
                    <input
                      id="sup-contact"
                      name="contact_person"
                      className="form-input"
                      value={form.contact_person}
                      onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="sup-phone">
                      Phone
                    </label>
                    <input
                      id="sup-phone"
                      name="phone"
                      className="form-input"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="sup-address">
                    Business Address
                  </label>
                  <input
                    id="sup-address"
                    name="address"
                    className="form-input"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label" htmlFor="sup-email">
                      Portal Login Email
                    </label>
                    <input
                      id="sup-email"
                      name="email"
                      type="email"
                      className="form-input"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="sup-status">
                      Status
                    </label>
                    <select
                      id="sup-status"
                      name="status"
                      className="form-select"
                      value={form.status}
                      onChange={(e) =>
                        setForm({ ...form, status: e.target.value === 'Inactive' ? 'Inactive' : 'Active' })
                      }
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                {!editingId && (
                  <div className="form-group">
                    <label className="form-label" htmlFor="sup-password">
                      Initial Portal Password
                    </label>
                    <input
                      id="sup-password"
                      name="password"
                      type="password"
                      className="form-input"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="Minimum 8 characters"
                      required
                    />
                  </div>
                )}

                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn btn-primary btn-pill-nest group">
                    <span>{saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Supplier'}</span>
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
