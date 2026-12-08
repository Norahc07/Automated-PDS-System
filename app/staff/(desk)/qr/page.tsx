"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export default function QrPage() {
  const [image, setImage] = useState("");
  const [url, setUrl] = useState("");

  useEffect(() => {
    const next = `${window.location.origin}/kiosk`;
    setUrl(next);
    void QRCode.toDataURL(next, { width: 360, margin: 1 }).then(setImage);
  }, []);

  return (
    <div className="mx-auto max-w-md text-center">
      <h1 className="font-serif text-3xl text-[#0c2340]">Kiosk QR</h1>
      <p className="mt-2 text-sm text-slate-600">Post this where clients can scan it. It opens the self-service PDS on this counter&apos;s address.</p>
      {image ? <img src={image} alt="QR code for the PDS kiosk" className="mx-auto mt-6 rounded-xl border bg-white p-3" /> : <p className="mt-6 text-sm">Preparing the code…</p>}
      <p className="mt-3 break-all text-sm text-slate-500">{url}</p>
    </div>
  );
}
