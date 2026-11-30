import { useEffect, useState } from "react";
import type { Lang } from "../../shared/schema";
import { langInfo } from "../lib/langs";
import { SAMPLE_SPOKEN } from "../lib/sample";

const ORDER: Lang[] = ["ml", "hi", "ta", "kn", "en"];
const lineFor = (l: Lang) => SAMPLE_SPOKEN[l].steps[1].say; // "turn right after the Milma booth"

// A road sign that says one turn in every language Pata speaks: said once, heard in each.
export function Sign() {
  const [i, setI] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden) setI((v) => (v + 1) % ORDER.length);
    }, 2800);
    return () => clearInterval(id);
  }, []);

  const l = ORDER[i];
  const caption = l === "ml" ? "Said once by the household, in Malayalam" : `Heard by a rider, in ${langInfo(l).english}`;

  return (
    <figure className="sign">
      <div className="sign-face">
        <svg className="sign-arrow" viewBox="0 0 48 48" aria-hidden="true">
          <path d="M14 44V24a9 9 0 0 1 9-9h11" />
          <path d="M31 6l11 9-11 9z" className="sign-arrow-head" />
        </svg>
        <div className="sign-text" aria-hidden="true">
          <p key={l} className="sign-line" lang={l}>
            {lineFor(l)}
          </p>
        </div>
      </div>
      <figcaption className="sign-cap" aria-hidden="true">
        <span key={l}>{caption}</span>
        <span className="sign-count">
          {i + 1} / {ORDER.length}
        </span>
      </figcaption>
      <p className="sr-only">One turn, in the five languages Pata speaks: {ORDER.map(lineFor).join(" ")}</p>
    </figure>
  );
}
