"use client";

import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { buildUpiLink, isValidUpiId, newPaymentNote } from "@/lib/upi";

const money = (n: number) => {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  return `₹${v.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};

/**
 * The counter "Scan to pay" card: QR for the exact amount with a fresh reference note every
 * `minutes`, payee details and the GPay number. Used for the live preview in Store Settings.
 */
export default function UpiQrCard({
  upiId,
  payee,
  gpayNumber,
  amount,
  minutes,
  className = "",
}: {
  upiId: string;
  payee: string;
  gpayNumber: string;
  amount: number;
  minutes: number;
  className?: string;
}) {
  const lifetime = Math.max(1, Math.min(60, Math.round(minutes) || 2)) * 60;
  const [note, setNote] = useState(newPaymentNote);
  const [left, setLeft] = useState(lifetime);
  const [qr, setQr] = useState("");
  const valid = isValidUpiId(upiId);

  useEffect(() => setLeft(lifetime), [lifetime]);
  useEffect(() => {
    const t = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) {
          setNote(newPaymentNote());
          return lifetime;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [lifetime]);

  const link = useMemo(
    () => (valid ? buildUpiLink({ upiId: upiId.trim(), payee, amount, note }) : ""),
    [valid, upiId, payee, amount, note],
  );
  useEffect(() => {
    if (!link) return setQr("");
    let cancelled = false;
    QRCode.toDataURL(link, { margin: 1, width: 320, errorCorrectionLevel: "M" })
      .then((u) => { if (!cancelled) setQr(u); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [link]);

  if (!valid) {
    return (
      <div className={`flex min-h-[260px] items-center justify-center rounded-2xl border border-dashed border-brand/30 bg-brand-tint p-6 text-center text-xs font-semibold text-gray-500 ${className}`}>
        {upiId.trim() ? "Check the UPI ID: it should look like name@bank." : "Enter a UPI ID to see the counter QR here."}
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-center justify-center rounded-2xl border border-brand/15 bg-brand-tint p-5 text-center ${className}`}>
      <div className="rounded-2xl bg-white p-3 shadow-sm">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt={`UPI QR to pay ${money(amount)}`} className="h-36 w-36" />
        ) : (
          <div className="h-36 w-36" />
        )}
      </div>
      <p className="mt-3 text-sm font-black text-black">Scan to pay {money(amount)}</p>
      <p className="mt-1 text-[11px] text-gray-600">Ask the customer to scan this with any UPI app.</p>
      <p className="text-[11px] text-gray-600">
        New QR in <b className="text-black">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</b> · note{" "}
        <span className="font-mono">{note}</span>
      </p>
      <p className="text-[11px] text-gray-600">
        Pays to <b className="break-all text-black">{upiId.trim()}</b>
      </p>
      {gpayNumber.trim() && (
        <p className="text-[11px] text-gray-600">
          Or the customer can pay to the GPay number <b className="text-black">{gpayNumber.trim()}</b>
        </p>
      )}
      <p className="mt-1 text-[10px] text-brand">Check your UPI app for the payment, then complete the bill.</p>
    </div>
  );
}
