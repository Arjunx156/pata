import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Route } from "../../shared/schema";
import { BackBar } from "../components/Brand";
import { GateCard } from "../components/GateCard";
import { LINES } from "../lib/langs";
import { routeLink } from "../lib/link";
import { speak } from "../lib/speech";

type Props = { route: Route; onEdit: () => void; onPreview: () => void; onBack: () => void };

export function Share({ route, onEdit, onPreview, onBack }: Props) {
  const link = routeLink(route);
  const lang = route.language;
  const [qr, setQr] = useState<string | null>(""); // null: the route is too long for a QR code
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(link, { errorCorrectionLevel: "L", margin: 1, width: 720, color: { dark: "#111418", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [link]);

  useEffect(() => {
    void speak(LINES[lang].linkReady, lang);
  }, [lang]);

  // The household's own language first, then English, so any rider can read what the link is.
  const message = [LINES[lang].shareText, lang === "en" ? "" : LINES.en.shareText, link].filter(Boolean).join("\n");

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
    <main className="screen screen-share">
      <BackBar onBack={onBack} />
      <div className="share-grid">
        <section className="stack enter">
          <h1 className="title">Share the way home</h1>
          <p className="said" lang={lang}>
            {LINES[lang].linkReady}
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
              <span key={String(copied)} className="swap">
                {copied ? "Copied" : "Copy link"}
              </span>
            </button>
          </div>
          <p className="muted">
            The route lives inside this link. Pata's server never stores where you live, so only people you send it to can open
            it.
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

        {qr === null ? (
          <section className="stack card-col enter">
            <p className="muted">
              This walk is too long to fit in a printed code. The link above holds all of it, so share that instead.
            </p>
          </section>
        ) : (
          <section className="stack card-col enter">
            <GateCard qr={qr} />
            <button type="button" className="btn" onClick={() => window.print()} disabled={!qr}>
              Print the card
            </button>
            <p className="muted">
              Put it up where riders get lost: the lane entrance, the shop at the corner, your gate. Anyone who scans it hears the
              way in their language.
            </p>
          </section>
        )}
      </div>
      {qr &&
        createPortal(
          <div className="print-sheet">
            <GateCard qr={qr} />
          </div>,
          document.body,
        )}
    </main>
  );
}
