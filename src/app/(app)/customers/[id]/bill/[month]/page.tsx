import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getSettings } from "@/lib/settings";
import { Empty } from "@/components/ui";
import { Icon } from "@/components/icons";
import PrintButton from "@/components/PrintButton";
import { ShareBillButton } from "@/components/BillReceipt";
import type { Receipt } from "@/lib/receipt";
import { fmtDate, money, num } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * A month's bill for one buyer, laid out to be printed or sent as-is: what
 * they took each day, the agreed rate, how many days, and what that comes to.
 */
export default async function CustomerBillPage({
  params,
}: {
  params: Promise<{ id: string; month: string }>;
}) {
  const user = await requireUser();
  if (!can.viewFinance(user.role)) return <p>Not permitted.</p>;

  const { id, month } = await params;
  if (!/^\d{4}-\d{2}$/.test(month)) notFound();

  const settings = await getSettings();
  const [year, monthNumber] = month.split("-").map(Number);
  const from = new Date(year, monthNumber - 1, 1, 0, 0, 0, 0);
  const to = new Date(year, monthNumber, 0, 23, 59, 59, 999);
  const daysInMonth = to.getDate();
  const label = from.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const customer = await prisma.customer.findUnique({ where: { id } });
  if (!customer) notFound();

  const sales = await prisma.sale.findMany({
    where: { customerId: id, date: { gte: from, lte: to } },
    select: { product: true, unit: true, quantity: true, unitPrice: true, amount: true },
    orderBy: { date: "asc" },
  });

  // A month may hold one monthly bill or a run of daily deliveries; either way
  // the buyer gets one line per product, with the rate they actually paid.
  const lines = [...sales
    .reduce((acc, s) => {
      const row = acc.get(s.product) ?? { product: s.product, unit: s.unit, quantity: 0, amount: 0 };
      row.quantity += Number(s.quantity);
      row.amount += Number(s.amount);
      acc.set(s.product, row);
      return acc;
    }, new Map<string, { product: string; unit: string; quantity: number; amount: number }>())
    .values()]
    .map((r) => ({
      ...r,
      perDay: r.quantity / daysInMonth,
      rate: r.quantity > 0 ? r.amount / r.quantity : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const total = lines.reduce((s, r) => s + r.amount, 0);

  // The same bill as a picture, for sending on WhatsApp.
  const receipt: Receipt = {
    farmName: settings.farmName,
    title: "Milk bill",
    monthLabel: label,
    days: daysInMonth,
    customerName: customer.name,
    customerPhone: customer.phone,
    customerAddress: customer.address,
    issued: fmtDate(new Date()),
    lines: lines.map((l) => ({
      product: l.product,
      detail: `${num(l.quantity, 3)} ${l.unit} in the month (${num(l.perDay, 2)}/day)`,
      rate: `${money(l.rate, settings.currency)}/${l.unit}`,
      total: money(l.amount, settings.currency),
    })),
    total: money(total, settings.currency),
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/customers/${customer.id}`}
          className="inline-flex items-center gap-1.5 text-[13.5px] text-muted hover:text-ink"
        >
          <Icon.back className="h-4 w-4" /> Back to {customer.name}
        </Link>
        {lines.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <ShareBillButton receipt={receipt} />
            <PrintButton />
          </div>
        )}
      </div>

      {lines.length === 0 ? (
        <Empty
          icon="🧾"
          title={`Nothing billed for ${label}`}
          hint="Bill the month on the buyer's page and it can be printed from here."
        />
      ) : (
        <article className="mx-auto max-w-2xl rounded-2xl border border-line bg-surface p-6 print:max-w-none print:rounded-none print:border-0">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
            <div className="min-w-0">
              <h1 className="text-[22px] font-semibold tracking-tight">{settings.farmName}</h1>
              <p className="mt-0.5 text-[13.5px] text-muted">Milk bill</p>
            </div>
            <div className="text-right">
              <div className="text-[18px] font-semibold">{label}</div>
              <div className="text-[13px] text-muted">{daysInMonth} days</div>
            </div>
          </header>

          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line py-4">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Billed to</div>
              <div className="mt-0.5 text-[16px] font-medium">{customer.name}</div>
              {customer.phone && <div className="text-[13.5px] text-muted">{customer.phone}</div>}
              {customer.address && <div className="text-[13.5px] text-muted">{customer.address}</div>}
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Issued</div>
              <div className="mt-0.5 text-[13.5px]">{fmtDate(new Date())}</div>
            </div>
          </div>

          <div className="scroll-x py-2">
            <table className="w-full min-w-[460px]">
              <thead>
                <tr>
                  <th className="th">Item</th>
                  <th className="th text-right">Per day</th>
                  <th className="th text-right">Days</th>
                  <th className="th text-right">Rate</th>
                  <th className="th text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.product} className="row">
                    <td className="td">
                      <span className="font-medium">{l.product}</span>
                      <span className="block text-[12.5px] text-muted">
                        {num(l.quantity, 3)} {l.unit} in the month
                      </span>
                    </td>
                    <td className="td text-right tabular-nums">{num(l.perDay, 2)} {l.unit}</td>
                    <td className="td text-right tabular-nums">{daysInMonth}</td>
                    <td className="td text-right tabular-nums">{money(l.rate, settings.currency)}/{l.unit}</td>
                    <td className="td text-right tabular-nums font-semibold">{money(l.amount, settings.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-2 flex items-center justify-between gap-3 border-t-2 border-line pt-4">
            <span className="text-[17px] font-semibold">Total payable</span>
            <span className="text-[22px] font-semibold tabular-nums">{money(total, settings.currency)}</span>
          </div>

          <p className="mt-6 border-t border-line pt-4 text-[12.5px] text-muted">
            {settings.farmName} · {label} · Thank you.
          </p>
        </article>
      )}
    </>
  );
}
