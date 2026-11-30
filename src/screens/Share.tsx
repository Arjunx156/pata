import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { Route } from "../../shared/schema";
import { LINES } from "../lib/langs";
import { routeLink } from "../lib/link";
import { speak } from "../lib/speech";
import { BackBar } from "./Record";

type Props = { route: Route; onEdit: () => void; onPreview: () => void; onBack: () => void };

export function Share({ route, onEdit, onPreview, onBack }: Props) {
  const link = routeLink(route);
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(link, { errorCorrectionLevel: "L", margin: 2, width: 640, color: { dark: "#111418", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(""));
  }, [link]);

  useEffect(() => {
    void speak(LINES[route.language].linkReady, route.language);
  }, [route.language]);

  const message = `Directions to my home, spoken step by step in your language: ${link}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="screen">
      <BackBar onBack={onBack} />
      <section className="stack">
        <h1 className="title">Your link is ready</h1>
        <p className="said" lang={route.language}>
          {LINES[route.language].linkReady}
        </p>
        <a
          className="btn btn-primary btn-big"
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
        >
          Share on WhatsApp
        </a>
        <div className="row">
          {"share" in navigator && (
            <button
              type="button"
              className="btn"
              onClick={() => void navigator.share({ title: "Pata", text: message }).catch(() => {})}
            >
              Share another way
            </button>
          )}
          <button type="button" className="btn" onClick={() => void copy()}>
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>

        {qr && (
          <figure className="qr">
            <img src={qr} alt="QR code for your Pata link" width={320} height={320} />
            <figcaption className="muted">Print it for the gate, or let a rider scan it from your screen.</figcaption>
          </figure>
        )}

        <p className="muted">
          The route lives inside this link. Pata's server never stores where you live, so only people you send it to can open it.
        </p>
        <div className="row">
          <button type="button" className="btn" onClick={onPreview}>
            Hear it as a rider
          </button>
          <button type="button" className="btn" onClick={onEdit}>
            Change something
          </button>
        </div>
      </section>
    </main>
  );
}
