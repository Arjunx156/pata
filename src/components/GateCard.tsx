import type { Lang } from "../../shared/schema";
import { LINES } from "../lib/langs";
import { Logo } from "./Brand";

const OTHERS: Lang[] = ["ml", "hi", "ta", "kn"];

// A printable card for the gate or the lane entrance: scan it, hear the way.
export function GateCard({ qr, compact }: { qr: string; compact?: boolean }) {
  return (
    <figure className={`gate-card ${compact ? "is-compact" : ""}`}>
      <div className="gc-head">
        <Logo size={compact ? 18 : 30} />
        <span className="gc-word">Pata</span>
        <span className="gc-gloss" lang="hi">
          पता
        </span>
      </div>
      <div className="gc-qr">{qr && <img src={qr} alt="QR code that opens the spoken directions" />}</div>
      <p className="gc-main">{LINES.en.scanCard}</p>
      {!compact && (
        <ul className="gc-langs">
          {OTHERS.map((l) => (
            <li key={l} lang={l}>
              {LINES[l].scanCard}
            </li>
          ))}
        </ul>
      )}
      <p className="gc-foot">No app needed · Malayalam, Hindi, Tamil, Kannada, English</p>
    </figure>
  );
}
