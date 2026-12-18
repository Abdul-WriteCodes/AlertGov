"use client";
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import dynamic from "next/dynamic";
import Script from "next/script";
import { KWARA_LGAS } from "@/lib/types";
import { allItems, delItem, putItem } from "@/lib/outbox";
import { Camera, ImagePlus, LocateFixed, Send } from "lucide-react";
import { MapSkeleton } from "./ui";

const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <MapSkeleton height={360} /> });
const SITEKEY = process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY;
type Msg = { kind: "ok" | "err" | "info"; text: string } | null;
/** The reported spot, and how it was made: a phone GPS fix, a pin placed by hand, or a GPS fix the person then moved. */
type Loc = { lat: number; lng: number; source: "gps" | "pin" | "adjusted"; accuracy: number | null };
type GpsState = "idle" | "searching" | "denied" | "unavailable";
const GPS_GOOD_M = 25;   // at or under this the fix is good enough to trust
const GPS_WEAK_M = 100;  // over this we ask the person to check the pin before sending
const GPS_STOP_M = 15;   // stop listening once we are this close
const GPS_MAX_MS = 20000; // never keep the phone's GPS running longer than this
type TurnstileApi = {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(id?: string): void;
  remove(id?: string): void;
};
type TurnstileWindow = Window & { turnstile?: TurnstileApi };

async function compress(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("compress failed"))), "image/jpeg", 0.8));
}

/** Says, in plain words, how much to trust the pin. This is the part the resident acts on. */
function LocStatus({ loc, gps }: { loc: Loc | null; gps: GpsState }) {
  if (gps === "denied") return <span className="loc-badge bad" role="status">Location is blocked. Allow it for this site, or tap the map.</span>;
  if (gps === "unavailable" && !loc) return <span className="loc-badge bad" role="status">Could not read your location. Tap the map to place a pin.</span>;
  if (!loc) return <span className="pill">No pin yet</span>;
  if (loc.source !== "gps") return <span className="loc-badge good" role="status">Pin placed by you. Zoom in and drag to fine-tune.</span>;
  const a = loc.accuracy ?? 0;
  const searching = gps === "searching";
  if (a <= GPS_GOOD_M) return <span className="loc-badge good" role="status">GPS accurate to about {a} m{searching ? ". Improving…" : ". Good."}</span>;
  if (a <= GPS_WEAK_M) return <span className="loc-badge fair" role="status">GPS about {a} m{searching ? ". Improving…" : ". Check the pin is on the exact spot."}</span>;
  return <span className="loc-badge bad" role="status">GPS only about {a} m{searching ? ". Improving…" : ". Drag the pin to the exact spot, or step outside and try again."}</span>;
}

export default function ReportForm() {
  const [description, setDescription] = useState("");
  const [lga, setLga] = useState("");
  const [landmark, setLandmark] = useState("");
  const [contact, setContact] = useState("");
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null); // small preview of the chosen photo
  const [photoError, setPhotoError] = useState<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [loc, setLoc] = useState<Loc | null>(null);
  const [gps, setGps] = useState<GpsState>("idle");
  const [weakOk, setWeakOk] = useState(false); // the person has seen the weak-GPS warning once

  useEffect(() => {
    if (!photo) { setPhotoUrl(null); return; }
    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  /** Used by both "Take a photo" and "Choose from gallery": shrink it, or say plainly that it could not be read. */
  async function choosePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so choosing the same photo again still counts
    if (!file) return;
    setPhotoError(null);
    try { setPhoto(await compress(file)); }
    catch { setPhoto(null); setPhotoError("That photo could not be read. Please try another one, or take a new photo."); }
  }
  const watchId = useRef<number | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bestAcc = useRef(Infinity);
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, setPending] = useState(0);
  const token = useRef<string | null>(null);
  const flushing = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const fallback = useRef(false); // set when the human check takes too long

  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    try {
      for (const item of await allItems()) {
        if (SITEKEY && !token.current && !fallback.current) {
          // Never fail silently: tell the person why nothing is sending.
          setMsg({ kind: "info", text: "Waiting for the human check to finish. If it takes long, your report will be sent without it." });
          break;
        }
        const fd = new FormData();
        fd.set("client_id", item.client_id);
        Object.entries(item.fields).forEach(([k, v]) => fd.set(k, String(v)));
        if (item.image) fd.set("image", item.image, "photo.jpg");
        if (token.current) fd.set("cf-turnstile-response", token.current);

        let res: Response;
        try {
          res = await fetch("/api/reports", { method: "POST", body: fd });
        } catch {
          setMsg({ kind: "info", text: "No connection. Your report is saved on this phone and will send automatically." });
          break;
        }
        if (SITEKEY) {
          token.current = null;
          (window as TurnstileWindow).turnstile?.reset(widget.current ?? undefined);
        }
        if (res.ok) {
          await delItem(item.client_id);
          setMsg({ kind: "ok", text: "Report received. Thank you. Similar reports are grouped so the right team sees one clear issue." });
        } else if (res.status === 400) {
          await delItem(item.client_id);
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          setMsg({ kind: "err", text: j.error ?? "This report was rejected. Please check the details." });
        } else {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          setMsg({ kind: "info", text: `Could not send yet (error ${res.status}${j.error ? `: ${j.error}` : ""}). It stays saved on this phone and will retry.` });
          break;
        }
      }
    } finally {
      flushing.current = false;
      setPending((await allItems()).length);
    }
  }, []);

  // Explicit rendering works on first load and after client-side navigation.
  const renderWidget = useCallback(() => {
    const ts = (window as TurnstileWindow).turnstile;
    if (!SITEKEY || !ts || !box.current || widget.current) return;
    widget.current = ts.render(box.current, {
      sitekey: SITEKEY,
      callback: (t: string) => { token.current = t; void flush(); },
      "expired-callback": () => { token.current = null; },
      "error-callback": (code: string) => {
        setMsg({ kind: "err", text: `The human check failed to load (code ${code}). Make sure ${location.hostname} is allowed in the Turnstile widget settings, then reload.` });
      },
    });
  }, [flush]);

  useEffect(() => {
    renderWidget();
    // If the check is slow or blocked on this network, do not leave the report stuck.
    const timer = SITEKEY ? setTimeout(() => { fallback.current = true; void flush(); }, 10000) : null;
    return () => {
      if (timer) clearTimeout(timer);
      if (widget.current) (window as TurnstileWindow).turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [renderWidget, flush]);

  useEffect(() => {
    const online = () => void flush();
    window.addEventListener("online", online);
    void flush();
    return () => window.removeEventListener("online", online);
  }, [flush]);

  function stopGps() {
    if (watchId.current !== null) { navigator.geolocation?.clearWatch(watchId.current); watchId.current = null; }
    if (stopTimer.current) { clearTimeout(stopTimer.current); stopTimer.current = null; }
    setGps((g) => (g === "searching" ? "idle" : g));
  }
  useEffect(() => () => {
    if (watchId.current !== null) navigator.geolocation?.clearWatch(watchId.current);
    if (stopTimer.current) clearTimeout(stopTimer.current);
  }, []);

  /**
   * A phone's FIRST position is often a rough cell-tower or Wi-Fi guess, hundreds of metres off, and it improves
   * over a few seconds as the GPS chip locks on. So listen, keep the most accurate fix, show how accurate it is,
   * and stop once it is good enough (or after 20 seconds).
   */
  function useGps() {
    if (!navigator.geolocation) { setGps("unavailable"); setMsg({ kind: "info", text: "This browser cannot read your location. Tap the map to drop a pin instead." }); return; }
    stopGps();
    bestAcc.current = Infinity;
    setGps("searching"); setMsg(null); setWeakOk(false);
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        const acc = p.coords.accuracy;
        if (acc < bestAcc.current) {
          bestAcc.current = acc;
          setLoc({ lat: p.coords.latitude, lng: p.coords.longitude, source: "gps", accuracy: Math.max(1, Math.round(acc)) });
        }
        if (acc <= GPS_STOP_M) stopGps();
      },
      (err) => {
        if (bestAcc.current !== Infinity) return; // already have a fix: a later hiccup does not matter
        stopGps();
        setGps(err.code === 1 ? "denied" : "unavailable");
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: GPS_MAX_MS },
    );
    stopTimer.current = setTimeout(() => {
      stopGps();
      if (bestAcc.current === Infinity) setGps("unavailable");
    }, GPS_MAX_MS);
  }

  /** The person tapped the map or dragged the pin: that is their choice, so stop the GPS from overriding it. */
  function placeByHand(p: { lat: number; lng: number }) {
    stopGps();
    setWeakOk(false);
    setLoc((prev) => ({ lat: p.lat, lng: p.lng, source: prev && prev.source !== "pin" ? "adjusted" : "pin", accuracy: null }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) return setMsg({ kind: "err", text: "Describe the problem in at least 10 characters." });
    if (!lga) return setMsg({ kind: "err", text: "Choose the local government area." });
    if (!loc) return setMsg({ kind: "err", text: "Drop a pin on the map or use your location." });
    stopGps();
    // A weak GPS fix is the one case where a wrong pin is likely. Ask once, never block: in an emergency the report must still go.
    if (loc.source === "gps" && (loc.accuracy ?? 0) > GPS_WEAK_M && !weakOk) {
      setWeakOk(true);
      return setMsg({ kind: "info", text: `Your phone's location is only accurate to about ${loc.accuracy} m. Switch to Satellite and drag the pin onto the exact spot. If it is already right, press Send report again.` });
    }

    await putItem({
      client_id: crypto.randomUUID(),
      fields: {
        description: description.trim(), landmark, lga, lat: loc.lat, lng: loc.lng, contact,
        loc_source: loc.source,
        ...(loc.source === "gps" && loc.accuracy ? { loc_accuracy: loc.accuracy } : {}),
      },
      image: photo,
      created: Date.now(),
    });
    setDescription(""); setLandmark(""); setContact(""); setPhoto(null); setLoc(null); setGps("idle"); setWeakOk(false);
    setMsg({ kind: "info", text: "Saved on this phone. Sending…" });
    await flush();
  }

  return (
    <form onSubmit={submit} className="report-layout" noValidate>
      {SITEKEY && (
        <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={renderWidget} />
      )}
      <section className="panel">
        <div className="panel-heading"><div><h3>What happened</h3><p>Tell us in your own words. The system finds the right team.</p></div></div>
        <div className="field">
          <label htmlFor="d">What is the problem?</label>
          <textarea id="d" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000}
            placeholder="English, Pidgin, Yoruba or Hausa. Say how long it has been there and who it affects." />
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="l">Local government area</label>
            <select id="l" value={lga} onChange={(e) => setLga(e.target.value)}>
              <option value="">Choose…</option>
              {KWARA_LGAS.map((l) => <option key={l}>{l}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="m">Nearby landmark</label>
            <input id="m" value={landmark} onChange={(e) => setLandmark(e.target.value)} maxLength={200} placeholder="e.g. opposite the central mosque" />
          </div>
        </div>
        <div className="field">
          <span className="field-label" id="photo-label">Photo (optional)</span>
          <div className="photo-actions" role="group" aria-labelledby="photo-label">
            <button type="button" className="secondary-btn compact" onClick={() => cameraRef.current?.click()}><Camera size={16} aria-hidden /> Take a photo</button>
            <button type="button" className="secondary-btn compact" onClick={() => galleryRef.current?.click()}><ImagePlus size={16} aria-hidden /> Choose from gallery</button>
          </div>
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={choosePhoto} />
          <input ref={galleryRef} type="file" accept="image/*" hidden onChange={choosePhoto} />
          {photoUrl && (
            <div className="photo-preview">
              {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen photo; next/image cannot optimise blob URLs */}
              <img src={photoUrl} alt="The photo you chose" />
              <button type="button" className="secondary-btn compact" onClick={() => { setPhoto(null); setPhotoError(null); }}>Remove</button>
            </div>
          )}
          {photoError && <p className="msg err" role="alert">{photoError}</p>}
          <p className="muted photo-hint">Show the problem only, and try to keep people&apos;s faces out of the photo.</p>
        </div>
        <div className="field">
          <label htmlFor="c">Phone or email (optional, never shown publicly)</label>
          <input id="c" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={120} />
        </div>
      </section>

      <section className="panel map-panel">
        <div className="panel-heading"><div><h3>Where is it</h3><p>Use your location, or tap the map and drag the pin onto the exact spot.</p></div></div>
        <div className="loc-actions">
          <button type="button" className="secondary-btn compact" onClick={useGps} disabled={gps === "searching"}>
            <LocateFixed size={15} aria-hidden /> {gps === "searching" ? "Finding you…" : "Use my location"}
          </button>
          <LocStatus loc={loc} gps={gps} />
        </div>
        <MapView pin={loc} accuracy={loc?.source === "gps" ? loc.accuracy : null} onPick={placeByHand} initialZoom={13} height={360} />
        <p className="loc-hint">The team goes to the place the pin shows. Zoom in, switch to Satellite to check the building or junction, and add a landmark above.</p>
      </section>

      <div className="report-foot">
        {SITEKEY && <div ref={box} style={{ minHeight: 65, marginBottom: 12 }} />}
        {msg && <p className={`msg ${msg.kind}`} role="status">{msg.text}</p>}
        {pending > 0 && <p className="msg info">{pending} report{pending === 1 ? "" : "s"} waiting to send.</p>}
        <button className="primary-btn" type="submit"><Send size={15} aria-hidden /> Send report</button>
      </div>
    </form>
  );
}
