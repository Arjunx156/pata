import type { Lang } from "../../shared/schema";
import { LANGUAGES } from "../lib/langs";

export function LanguagePicker({ question, onPick }: { question: string; onPick: (l: Lang) => void }) {
  return (
    <section className="stack">
      <h1 className="title">{question}</h1>
      <div className="langs">
        {LANGUAGES.map((l) => (
          <button key={l.code} type="button" className="lang" lang={l.code} onClick={() => onPick(l.code)}>
            <span className="lang-native">{l.native}</span>
            {l.code !== "en" && <span className="lang-en">{l.english}</span>}
          </button>
        ))}
      </div>
    </section>
  );
}
