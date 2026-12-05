"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import ActionForm, { SubmitButton } from "./ActionForm";
import { ReceiptPreview } from "./BillReceipt";
import { recordMonthlyBillAction } from "@/app/actions/customers";
import { Field } from "./ui";
import { fmtDate, money, num } from "@/lib/format";
import type { Receipt } from "@/lib/receipt";

export type BillRate = {
  id: string;
  product: string;
  unit: string;
  unitPrice: number;
  dailyQty: number | null;
};

const daysInMonth = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return y && m ? new Date(y, m, 0).getDate() : 30;
};

/**
 * Bills a month in one go. The quantity starts from the buyer's usual daily
 * amount across that month's days, so an unchanged month is accepted as-is —
 * and when they took more or less, the total is simply typed over.
 *
 * Nothing is saved straight away: "Preview bill" first shows the bill exactly
 * as the buyer will get it, and it is saved from there.
 */
export default function MonthlyBillForm({
  customerId, rates, currency, farmName, customer,
}: {
  customerId: string;
  rates: BillRate[];
  currency: string;
  farmName: string;
  customer: { name: string; phone: string | null; address: string | null };
}) {
  const thisMonth = new Date().toISOString().slice(0, 7);

  const [rateId, setRateId] = useState(rates[0]?.id ?? "");
  const rate = rates.find((r) => r.id === rateId) ?? null;

  const [month, setMonth] = useState(thisMonth);
  const [price, setPrice] = useState(rate ? String(rate.unitPrice) : "");
  const [qty, setQty] = useState("");
  const [touched, setTouched] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [savedMonth, setSavedMonth] = useState<string | null>(null);

  const days = daysInMonth(month);
  // Until the quantity is edited it tracks the usual daily amount, so changing
  // the month re-estimates instead of leaving a stale total behind.
  const suggested = rate?.dailyQty != null ? Math.round(rate.dailyQty * days * 1000) / 1000 : null;
  const effectiveQty = touched || suggested === null ? qty : String(suggested);

  // Rounded the way the server rounds when it saves, so the preview matches.
  const total = useMemo(() => {
    const q = Math.round((Number(effectiveQty) || 0) * 100) / 100;
    return Math.round(q * (Number(price) || 0) * 100) / 100;
  }, [effectiveQty, price]);

  function onRate(id: string) {
    setRateId(id);
    const next = rates.find((r) => r.id === id);
    if (!next) return;
    setPrice(String(next.unitPrice));
    setTouched(false);
  }

  const unit = rate?.unit ?? "litre";
  const qtyNum = Number(effectiveQty);
  const priceNum = Number(price);
  const ready = /^\d{4}-\d{2}$/.test(month) && qtyNum > 0 && priceNum > 0;

  const [y, m] = month.split("-").map(Number);
  const monthLabel = y && m
    ? new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : month;

  const receipt: Receipt = {
    farmName,
    title: "Milk bill",
    monthLabel,
    days,
    customerName: customer.name,
    customerPhone: customer.phone,
    customerAddress: customer.address,
    issued: fmtDate(new Date()),
    lines: [{
      product: rate?.product ?? "Milk",
      detail: `${num(qtyNum, 3)} ${unit} in the month (${num(qtyNum / days, 2)}/day)`,
      rate: `${money(priceNum, currency)}/${unit}`,
      total: money(total, currency),
    }],
    total: money(total, currency),
    draft: true,
  };

  return (
    <ActionForm
      action={recordMonthlyBillAction}
      className="grid gap-4"
      resetOnSuccess={false}
      onSuccess={() => { setSavedMonth(month); setPreviewing(false); }}
    >
      <input type="hidden" name="customerId" value={customerId} />
      {rate && <input type="hidden" name="rateId" value={rate.id} />}

      {previewing && (
        <div className="grid gap-3">
          <div className="text-[13px] text-muted">
            This is the bill {customer.name} will get. Check it, then save.
          </div>
          <ReceiptPreview receipt={receipt} />
          <div className="flex flex-wrap gap-2">
            <SubmitButton>Save month&rsquo;s bill</SubmitButton>
            <button type="button" className="btn-ghost" onClick={() => setPreviewing(false)}>
              Change something
            </button>
          </div>
        </div>
      )}

      {/* Kept mounted while previewing (just hidden) so the values still submit. */}
      <div className={previewing ? "hidden" : "grid gap-4"}>

      {rates.length > 1 && (
        <Field label="Product *">
          <select className="input" value={rateId} onChange={(e) => onRate(e.target.value)}>
            {rates.map((r) => (
              <option key={r.id} value={r.id}>
                {r.product} — {money(r.unitPrice, currency)} / {r.unit}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field label="Month *">
        <input
          type="month" name="month" required className="input"
          value={month} onChange={(e) => setMonth(e.target.value)}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={`Total ${unit}s this month *`}
          hint={suggested !== null ? `Usual: ${num(suggested, 3)} (${rate?.dailyQty}/day × ${days} days)` : `Across all ${days} days`}
        >
          <input
            name="quantity" required inputMode="decimal" className="input"
            value={effectiveQty}
            onChange={(e) => { setTouched(true); setQty(e.target.value); }}
            placeholder={suggested !== null ? String(suggested) : "60"}
          />
        </Field>
        <Field label={`Price per ${unit} *`} hint="For this month only">
          <input
            name="unitPrice" required inputMode="decimal" className="input"
            value={price} onChange={(e) => setPrice(e.target.value)} placeholder="190"
          />
        </Field>
      </div>

      <Field label="Notes">
        <input name="notes" className="input" placeholder="Optional" />
      </Field>

      <div className="rounded-xl border border-line bg-surface2 px-3 py-2.5 text-[13.5px]">
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted">Bill for this month</span>
          <span className="font-semibold tabular-nums">{money(total, currency)}</span>
        </div>
      </div>

      <button
        type="button"
        className="btn-primary"
        disabled={!ready}
        onClick={() => { setSavedMonth(null); setPreviewing(true); }}
      >
        Preview bill
      </button>
      </div>

      {savedMonth && !previewing && (
        <Link href={`/customers/${customerId}/bill/${savedMonth}`} className="btn-ghost btn-sm justify-self-start">
          Open the bill to print or send on WhatsApp →
        </Link>
      )}
    </ActionForm>
  );
}
