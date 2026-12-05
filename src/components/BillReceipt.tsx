"use client";

import { useEffect, useRef, useState } from "react";
import { drawReceipt, receiptBlob, receiptFileName, receiptText, whatsappNumber, type Receipt } from "@/lib/receipt";

/** The bill exactly as the buyer will receive it: the same picture that gets sent. */
export function ReceiptPreview({ receipt, className = "" }: { receipt: Receipt; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const key = JSON.stringify(receipt);

  useEffect(() => {
    // Drawn after a short pause so typing in the form doesn't redraw on every key.
    const t = setTimeout(() => setSrc(drawReceipt(JSON.parse(key) as Receipt).toDataURL("image/png")), 120);
    return () => clearTimeout(t);
  }, [key]);

  return (
    <div className={`overflow-hidden rounded-xl border border-line bg-white ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`${receipt.title} for ${receipt.customerName}, ${receipt.monthLabel}`} className="block h-auto w-full" />
      ) : (
        <div className="aspect-[3/4] w-full animate-pulse bg-surface2" />
      )}
    </div>
  );
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Sends the bill as a picture. On a phone the share sheet opens with the image
 * attached, and WhatsApp is one tap away. Where a browser can't share files
 * (most desktops), the picture is saved and WhatsApp opens on the buyer's chat
 * with the bill written out, ready for the picture to be dropped in.
 */
export function ShareBillButton({ receipt }: { receipt: Receipt }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [canShareFiles, setCanShareFiles] = useState(false);

  const phone = whatsappNumber(receipt.customerPhone);
  const text = receiptText(receipt);
  const chatUrl = `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;

  function open() {
    // Checked as the dialog opens: phones can attach the picture straight to
    // WhatsApp through the share sheet, most desktop browsers can't.
    let files = false;
    try {
      const probe = new File([new Blob()], "probe.png", { type: "image/png" });
      files = typeof navigator.canShare === "function" && navigator.canShare({ files: [probe] });
    } catch {
      files = false;
    }
    setCanShareFiles(files);
    setNote(null);
    dialog.current?.showModal();
  }

  async function shareImage() {
    setBusy(true);
    setNote(null);
    try {
      const blob = await receiptBlob(receipt);
      if (!blob) throw new Error("no image");
      const file = new File([blob], receiptFileName(receipt), { type: "image/png" });
      await navigator.share({ files: [file], text, title: `${receipt.title} — ${receipt.monthLabel}` });
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setNote("Couldn't open sharing here. Save the picture and send it from WhatsApp instead.");
    } finally {
      setBusy(false);
    }
  }

  async function saveImage(openChat: boolean) {
    setBusy(true);
    setNote(null);
    try {
      const blob = await receiptBlob(receipt);
      if (!blob) throw new Error("no image");
      downloadBlob(blob, receiptFileName(receipt));
      if (openChat) {
        window.open(chatUrl, "_blank", "noopener");
        setNote("Picture saved. Attach it in the WhatsApp chat that just opened.");
      } else {
        setNote("Picture saved to your downloads.");
      }
    } catch {
      setNote("Couldn't make the picture in this browser.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="btn btn-sm bg-[#25d366] font-medium text-[#08361c] hover:brightness-95"
      >
        Send on WhatsApp
      </button>

      <dialog
        ref={dialog}
        onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}
        className="w-[min(92vw,30rem)] rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/50"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <div className="font-semibold">Send bill on WhatsApp</div>
            <div className="truncate text-[12.5px] text-muted">
              {receipt.customerName}{phone ? ` · +${phone}` : " · no phone number saved"}
            </div>
          </div>
          <button type="button" onClick={() => dialog.current?.close()} className="btn-ghost btn-sm" aria-label="Close">✕</button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-4">
          <ReceiptPreview receipt={receipt} />
        </div>

        <div className="grid gap-2 border-t border-line p-4">
          {canShareFiles ? (
            <button type="button" disabled={busy} onClick={shareImage} className="btn-primary">
              {busy ? "Preparing…" : "Share picture (choose WhatsApp)"}
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={() => saveImage(true)} className="btn-primary">
              {busy ? "Preparing…" : "Save picture & open WhatsApp"}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={() => saveImage(false)} className="btn-ghost btn-sm">
              Download picture
            </button>
            <a href={chatUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost btn-sm text-center">
              Send as text only
            </a>
          </div>
          {!phone && (
            <p className="text-[12.5px] text-muted">
              Add the buyer&rsquo;s phone number on their page and WhatsApp will open straight on their chat.
            </p>
          )}
          {note && <p role="status" className="text-[12.5px] text-muted">{note}</p>}
        </div>
      </dialog>
    </>
  );
}
