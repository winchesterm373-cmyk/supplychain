export function formatPHP(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '₱0.00';
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value.length === 10 ? `${value}T00:00:00` : value) : value;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function todayISODate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export type StockStatus = 'Out of Stock' | 'Low Stock' | 'In Stock';

export function getStockStatus(currentStock: number, reorderLevel: number): StockStatus {
  if (currentStock <= 0) return 'Out of Stock';
  if (currentStock <= reorderLevel) return 'Low Stock';
  return 'In Stock';
}

export type POStatus = 'Pending' | 'Accepted' | 'Declined' | 'Shipped' | 'Received' | 'Cancelled';

export function getPoStatusClass(status: string): string {
  switch (status) {
    case 'Pending':
      return 'badge badge-warning';
    case 'Accepted':
      return 'badge badge-info';
    case 'Shipped':
      return 'badge badge-indigo';
    case 'Received':
      return 'badge badge-success';
    case 'Declined':
    case 'Cancelled':
      return 'badge badge-danger';
    default:
      return 'badge badge-neutral';
  }
}

export function getStockStatusClass(status: StockStatus): string {
  switch (status) {
    case 'In Stock':
      return 'badge badge-success';
    case 'Low Stock':
      return 'badge badge-warning';
    case 'Out of Stock':
      return 'badge badge-danger';
  }
}
