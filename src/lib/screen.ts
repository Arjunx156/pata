import type { Lang, Route } from "../../shared/schema";

// Every place in the app. lang is set when someone asked by voice, so Pata skips the language question.
export type Screen =
  | { name: "home" }
  | { name: "record"; lang?: Lang }
  | { name: "review"; route: Route; unclear: string[] }
  | { name: "share"; route: Route }
  | { name: "follow"; route: Route; from: "link" | "home" | "share"; lang?: Lang };

export type Go = (next: Screen) => void;
