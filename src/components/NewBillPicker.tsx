"use client";

import { useState } from "react";
import MonthlyBillForm, { type BillRate } from "./MonthlyBillForm";
import { Field } from "./ui";

export type BillBuyer = {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  rates: BillRate[];
};

/** Pick a buyer, then bill a month for them, with the same preview as on their page. */
export default function NewBillPicker({
  buyers, currency, farmName,
}: {
  buyers: BillBuyer[];
  currency: string;
  farmName: string;
}) {
  const [buyerId, setBuyerId] = useState(buyers[0]?.id ?? "");
  const buyer = buyers.find((b) => b.id === buyerId) ?? null;

  return (
    <div className="grid gap-4">
      <Field label="Buyer *">
        <select className="input" value={buyerId} onChange={(e) => setBuyerId(e.target.value)}>
          {buyers.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </Field>
      {buyer && (
        <MonthlyBillForm
          key={buyer.id}
          customerId={buyer.id}
          rates={buyer.rates}
          currency={currency}
          farmName={farmName}
          customer={{ name: buyer.name, phone: buyer.phone, address: buyer.address }}
        />
      )}
    </div>
  );
}
