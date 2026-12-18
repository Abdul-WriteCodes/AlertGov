"use client";
import { useEffect, useState } from "react";

/** Where the issue board stacks into one column (map, then list). Matches the 1100px breakpoint in globals.css. */
export const COMPACT = "(max-width: 1100px)";

/** True while the screen matches the media query. False on the first render (server and browser agree), then updates. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(query);
    const update = () => setMatches(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, [query]);
  return matches;
}
