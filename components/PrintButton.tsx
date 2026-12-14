'use client';

import { Printer } from 'lucide-react';

export default function PrintButton({ label = 'Print PO' }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn btn-secondary no-print"
    >
      <Printer size={16} />
      {label}
    </button>
  );
}
