import type { Lang } from "../../shared/schema";
import { LANGUAGES, phoneLang } from "../lib/langs";

export function LanguagePicker({ question, onPick }: { question: string; onPick: (l: Lang) => void }) {
  const suggested = phoneLang();
  return (
    <section className="stack">
      <h1 className="title">{question}</h1>
      <div className="langs">
        {LANGUAGES.map((l, i) => (
          <button
            key={l.code}
            type="button"
            className="lang"
            lang={l.code}
            style={{ "--i": i } as React.CSSProperties}
            onClick={() => onPick(l.code)}
          >
            <span className="lang-native">{l.native}</span>
            {l.code !== "en" && <span className="lang-en">{l.english}</span>}
            {l.code === suggested && <span className="lang-hint">Your phone's language</span>}
          </button>
        ))}
      </div>
    </section>
  );
}
