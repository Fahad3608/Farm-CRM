/**
 * A bill drawn as a picture, so it can be sent on WhatsApp the way a paper
 * receipt would be: one image the buyer can open on any phone. Every figure
 * arrives already formatted, so the picture says exactly what the bill page
 * says.
 */

export type ReceiptLine = {
  product: string;
  /** e.g. "60 litre in the month" */
  detail: string;
  /** e.g. "Rs 190/litre" */
  rate: string;
  total: string;
};

export type Receipt = {
  farmName: string;
  title: string;
  monthLabel: string;
  days: number;
  customerName: string;
  customerPhone?: string | null;
  customerAddress?: string | null;
  issued: string;
  lines: ReceiptLine[];
  total: string;
  /** Shown faintly across the top while the bill is not saved yet. */
  draft?: boolean;
};

/**
 * The number WhatsApp wants in a wa.me link: country code and number, digits
 * only. Local numbers ("0300 1234567") are read as being in the farm's
 * country, Pakistan unless told otherwise.
 */
export function whatsappNumber(phone: string | null | undefined, countryCode = "92"): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;
  if (trimmed.startsWith("+")) {
    // Already international.
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = countryCode + digits.slice(1);
  } else if (digits.length <= 10) {
    // "300 1234567" with the leading zero left off.
    digits = countryCode + digits;
  }
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

/** The message that goes with the picture, or on its own where no picture can be attached. */
export function receiptText(r: Receipt): string {
  const lines = r.lines.map((l) => `• ${l.product}: ${l.detail} × ${l.rate} = ${l.total}`);
  return [
    `*${r.farmName}* — ${r.title}`,
    `${r.monthLabel} (${r.days} days)`,
    `Billed to: ${r.customerName}`,
    "",
    ...lines,
    "",
    `*Total payable: ${r.total}*`,
    "Thank you.",
  ].join("\n");
}

export function receiptFileName(r: Receipt): string {
  const slug = `${r.customerName} ${r.monthLabel}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `bill-${slug || "receipt"}.png`;
}

// Fixed light colours: a receipt looks the same whatever theme the sender uses.
const C = {
  paper: "#ffffff",
  band: "#246c43",
  bandInk: "#ffffff",
  ink: "#18201a",
  muted: "#58695e",
  line: "#e0e4dc",
  soft: "#f4f6f2",
};
const FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const W = 720;
const PAD = 40;

function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

function layoutHeight(r: Receipt): number {
  const customerRows = 1 + (r.customerPhone ? 1 : 0) + (r.customerAddress ? 1 : 0);
  return 150 + 40 + customerRows * 26 + 34 + 40 + r.lines.length * 64 + 110 + 70;
}

/** Draws the receipt onto a new canvas, at twice its size so it stays sharp on phones. */
export function drawReceipt(r: Receipt, scale = 2): HTMLCanvasElement {
  const H = layoutHeight(r);
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.scale(scale, scale);
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);

  // Header band: farm name, bill title, month.
  ctx.fillStyle = C.band;
  ctx.fillRect(0, 0, W, 130);
  ctx.fillStyle = C.bandInk;
  ctx.font = `600 30px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(fit(ctx, r.farmName, W - PAD * 2 - 230), PAD, 62);
  ctx.font = `400 18px ${FONT}`;
  ctx.globalAlpha = 0.85;
  ctx.fillText(r.title, PAD, 94);
  ctx.globalAlpha = 1;
  ctx.textAlign = "right";
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText(r.monthLabel, W - PAD, 62);
  ctx.font = `400 16px ${FONT}`;
  ctx.globalAlpha = 0.85;
  ctx.fillText(`${r.days} days`, W - PAD, 92);
  ctx.globalAlpha = 1;

  let y = 150;

  // Billed to / issued.
  y += 24;
  ctx.textAlign = "left";
  ctx.fillStyle = C.muted;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText("BILLED TO", PAD, y);
  ctx.textAlign = "right";
  ctx.fillText(r.draft ? "PREVIEW" : "ISSUED", W - PAD, y);
  y += 26;
  ctx.textAlign = "left";
  ctx.fillStyle = C.ink;
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText(fit(ctx, r.customerName, W - PAD * 2 - 200), PAD, y);
  ctx.textAlign = "right";
  ctx.font = `400 16px ${FONT}`;
  ctx.fillText(r.draft ? "Not saved yet" : r.issued, W - PAD, y);
  ctx.textAlign = "left";
  ctx.fillStyle = C.muted;
  ctx.font = `400 15px ${FONT}`;
  for (const extra of [r.customerPhone, r.customerAddress]) {
    if (!extra) continue;
    y += 26;
    ctx.fillText(fit(ctx, extra, W - PAD * 2), PAD, y);
  }

  y += 30;
  ctx.fillStyle = C.line;
  ctx.fillRect(PAD, y, W - PAD * 2, 1);

  // Table header.
  y += 34;
  ctx.fillStyle = C.muted;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("ITEM", PAD, y);
  ctx.textAlign = "right";
  ctx.fillText("RATE", W - PAD - 170, y);
  ctx.fillText("TOTAL", W - PAD, y);
  y += 6;

  for (const l of r.lines) {
    y += 30;
    ctx.textAlign = "left";
    ctx.fillStyle = C.ink;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(fit(ctx, l.product, W - PAD * 2 - 360), PAD, y);
    ctx.textAlign = "right";
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText(l.rate, W - PAD - 170, y);
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(l.total, W - PAD, y);
    ctx.textAlign = "left";
    ctx.fillStyle = C.muted;
    ctx.font = `400 14px ${FONT}`;
    ctx.fillText(fit(ctx, l.detail, W - PAD * 2 - 360), PAD, y + 22);
    y += 34;
    ctx.fillStyle = C.line;
    ctx.fillRect(PAD, y, W - PAD * 2, 1);
  }

  // Total box.
  y += 24;
  ctx.fillStyle = C.soft;
  ctx.fillRect(PAD, y, W - PAD * 2, 70);
  ctx.fillStyle = C.ink;
  ctx.textAlign = "left";
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText("Total payable", PAD + 20, y + 43);
  ctx.textAlign = "right";
  ctx.font = `700 28px ${FONT}`;
  ctx.fillText(r.total, W - PAD - 20, y + 46);
  y += 70;

  // Footer.
  y += 44;
  ctx.textAlign = "center";
  ctx.fillStyle = C.muted;
  ctx.font = `400 14px ${FONT}`;
  ctx.fillText(fit(ctx, `${r.farmName} · ${r.monthLabel} · Thank you.`, W - PAD * 2), W / 2, y);

  if (r.draft) {
    ctx.save();
    ctx.translate(W / 2, H / 2 + 40);
    ctx.rotate(-Math.PI / 8);
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(190, 58, 52, 0.10)";
    ctx.font = `800 110px ${FONT}`;
    ctx.fillText("PREVIEW", 0, 0);
    ctx.restore();
  }

  return canvas;
}

export function receiptBlob(r: Receipt): Promise<Blob | null> {
  const canvas = drawReceipt(r);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}
