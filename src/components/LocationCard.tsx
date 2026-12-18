"use client";
import { useState } from "react";
import { Check, Copy, Navigation } from "lucide-react";
import type { Cluster } from "@/lib/types";

/** How far to trust the dot. Thresholds match what a crew can act on: a street frontage, a block, or just "the area". */
function confidence(r: number | null): { tone: "good" | "fair" | "bad" | "none"; title: string; advice: string } {
  if (r === null || r === undefined) return { tone: "none", title: "Accuracy not recorded", advice: "This report came in before location accuracy was tracked. Use the landmark to confirm." };
  if (r <= 30) return { tone: "good", title: `Precise location, within about ${r} m`, advice: "The pin is reliable. A crew can go straight to it." };
  if (r <= 100) return { tone: "fair", title: `Approximate location, within about ${r} m`, advice: "Check the landmark and photo when you arrive: the spot may be a few doors away." };
  return { tone: "bad", title: `Rough area only, within about ${r} m`, advice: "Do not rely on the dot alone. Confirm with the landmark, the photo or the reporter before sending a crew." };
}

/**
 * Everything a responder needs to get to the right place: how far to trust the pin, the landmark the residents
 * wrote, the coordinates, and one tap to open turn-by-turn directions in the phone's maps app.
 * Landmarks are citizen text. React renders them as plain text, so they cannot inject markup.
 */
export default function LocationCard({ issue, landmarks }: { issue: Cluster; landmarks: string[] }) {
  const [copied, setCopied] = useState(false);
  const c = confidence(issue.loc_radius_m);
  const coords = `${issue.lat.toFixed(5)}, ${issue.lng.toFixed(5)}`;
  const nav = `https://www.google.com/maps/dir/?api=1&destination=${issue.lat.toFixed(6)},${issue.lng.toFixed(6)}&travelmode=driving`;
  const seen = Array.from(new Set(landmarks.map((l) => l.trim()).filter(Boolean))).slice(0, 3);

  async function copy() {
    try {
      await navigator.clipboard.writeText(coords);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked: the coordinates are on screen to copy by hand */ }
  }

  return (
    <section className="loc-card" aria-label="Location">
      <h3>Location</h3>
      <span className={`loc-badge ${c.tone === "none" ? "fair" : c.tone}`}>{c.title}</span>
      <p className="loc-advice">{c.advice}</p>
      {seen.length > 0 && (
        <p className="loc-landmark"><b>Landmark{seen.length > 1 ? "s" : ""}:</b> {seen.join(" · ")}</p>
      )}
      <div className="loc-row">
        <code className="loc-coords">{coords}</code>
        <button type="button" className="secondary-btn compact" onClick={copy}>
          {copied ? <><Check size={14} aria-hidden /> Copied</> : <><Copy size={14} aria-hidden /> Copy</>}
        </button>
        <a className="primary-btn compact" href={nav} target="_blank" rel="noopener noreferrer">
          <Navigation size={14} aria-hidden /> Navigate
        </a>
      </div>
    </section>
  );
}
