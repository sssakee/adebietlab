"use client";
import { Printer } from "lucide-react";

export function PrintButton({ label = "Басып шығару / PDF" }: { label?: string }) {
  return (
    <button type="button" className="btn-gold h-12 px-6 print:hidden" onClick={() => window.print()}>
      <Printer className="size-5" aria-hidden="true" /> {label}
    </button>
  );
}
