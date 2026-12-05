import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getSettings } from "@/lib/settings";
import { Empty, PageHeader, Section, StatTile } from "@/components/ui";
import NewBillPicker from "@/components/NewBillPicker";
import { money, num } from "@/lib/format";

export const dynamic = "force-dynamic";

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

/**
 * Every bill in one place: make a new one for any buyer, and open any month's
 * bill to preview, print or send on WhatsApp.
 */
export default async function BillsPage() {
  const user = await requireUser();
  if (!can.viewFinance(user.role)) return <p>Not permitted.</p>;
  const settings = await getSettings();
  const canEdit = can.editFinance(user.role);

  const [buyers, sales] = await Promise.all([
    prisma.customer.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      include: { rates: { where: { active: true }, orderBy: { product: "asc" } } },
    }),
    prisma.sale.findMany({
      select: {
        date: true, amount: true, quantity: true, unit: true, product: true,
        customer: { select: { id: true, name: true, phone: true } },
      },
      orderBy: { date: "desc" },
    }),
  ]);

  // One bill per buyer per month, however it was recorded (a monthly total or daily deliveries).
  const bills = new Map<string, {
    month: string; label: string; customerId: string; customer: string; phone: string | null;
    products: Map<string, { quantity: number; unit: string }>; amount: number;
  }>();
  for (const s of sales) {
    const month = monthKey(s.date);
    const key = `${s.customer.id}|${month}`;
    const bill = bills.get(key) ?? {
      month,
      label: s.date.toLocaleDateString(undefined, { month: "long", year: "numeric" }),
      customerId: s.customer.id,
      customer: s.customer.name,
      phone: s.customer.phone,
      products: new Map(),
      amount: 0,
    };
    const p = bill.products.get(s.product) ?? { quantity: 0, unit: s.unit };
    p.quantity += Number(s.quantity);
    bill.products.set(s.product, p);
    bill.amount += Number(s.amount);
    bills.set(key, bill);
  }
  const rows = [...bills.values()].sort(
    (a, b) => b.month.localeCompare(a.month) || a.customer.localeCompare(b.customer),
  );

  const thisMonth = monthKey(new Date());
  const thisMonthRows = rows.filter((r) => r.month === thisMonth);
  const thisMonthTotal = thisMonthRows.reduce((s, r) => s + r.amount, 0);
  const allTotal = rows.reduce((s, r) => s + r.amount, 0);

  const billable = buyers
    .filter((b) => b.rates.length > 0)
    .map((b) => ({
      id: b.id,
      name: b.name,
      phone: b.phone,
      address: b.address,
      rates: b.rates.map((r) => ({
        id: r.id,
        product: r.product,
        unit: r.unit,
        unitPrice: Number(r.unitPrice),
        dailyQty: r.dailyQty === null ? null : Number(r.dailyQty),
      })),
    }));

  return (
    <>
      <PageHeader title="Bills" subtitle="Make a bill, check the preview, then print it or send it on WhatsApp" />

      <div className="mb-4 grid grid-cols-2 gap-3">
        <StatTile label="Billed this month" value={money(thisMonthTotal, settings.currency)} tone="good" hint={`${thisMonthRows.length} bill${thisMonthRows.length === 1 ? "" : "s"}`} />
        <StatTile label="All bills" value={String(rows.length)} hint={`${money(allTotal, settings.currency)} in total`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start">
        {canEdit && (
          <Section title="Make a bill" subtitle="Pick a buyer and month, preview it, then save">
            <div className="p-4">
              {billable.length === 0 ? (
                <Empty
                  icon="🥛"
                  title="No buyers with a price yet"
                  hint="Add a buyer and what they pay per unit under Customers, then bill them here."
                  action={<Link href="/customers" className="btn-ghost btn-sm">Go to Customers</Link>}
                />
              ) : (
                <NewBillPicker buyers={billable} currency={settings.currency} farmName={settings.farmName} />
              )}
            </div>
          </Section>
        )}

        <Section title="All bills" subtitle={rows.length ? "Most recent first · open one to preview, print or send" : "Nothing billed yet"}>
          {rows.length === 0 ? (
            <Empty icon="🧾" title="No bills yet" hint="Make a bill and it shows up here." />
          ) : (
            <div className="scroll-x">
              <table className="w-full min-w-[560px]">
                <thead>
                  <tr>
                    <th className="th">Month</th>
                    <th className="th">Buyer</th>
                    <th className="th">Items</th>
                    <th className="th text-right">Total</th>
                    <th className="th" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={`${r.customerId}|${r.month}`} className="row">
                      <td className="td whitespace-nowrap">{r.label}</td>
                      <td className="td">
                        <Link href={`/customers/${r.customerId}`} className="font-medium hover:underline">{r.customer}</Link>
                        {r.phone && <span className="block text-[12.5px] text-muted">{r.phone}</span>}
                      </td>
                      <td className="td text-[13px] text-muted">
                        {[...r.products.entries()].map(([product, p]) => `${product} ${num(p.quantity, 3)} ${p.unit}`).join(", ")}
                      </td>
                      <td className="td text-right tabular-nums font-semibold">{money(r.amount, settings.currency)}</td>
                      <td className="td text-right">
                        <Link href={`/customers/${r.customerId}/bill/${r.month}`} className="btn-ghost btn-sm whitespace-nowrap">
                          Open bill
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </div>
    </>
  );
}
