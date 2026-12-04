"use client";

/** Opens the browser's print dialog for the page it sits on. */
export default function PrintButton({ label = "Print bill" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary btn-sm">
      {label}
    </button>
  );
}
