'use client';

import { Printer } from '@phosphor-icons/react';

export default function PrintButton({ label = 'Print PO' }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn btn-secondary no-print"
    >
      <Printer size={17} weight="light" />
      {label}
    </button>
  );
}
