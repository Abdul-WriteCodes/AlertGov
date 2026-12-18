"use client";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ILORIN_CENTER } from "@/lib/types";

export type Pt = {
  id: string; lat: number; lng: number; label: string; count: number; level: string; agency?: string;
  /** Radius of doubt in metres. Drawn as a dashed ring around the selected issue. */
  radius?: number | null;
};

// Map tiles live in ONE place so the provider can be swapped without touching the component.
// tile.openstreetmap.org is meant for light use: for production traffic set NEXT_PUBLIC_STREET_TILE_URL to a
// provider you have an account with (it takes the same {z}/{x}/{y} pattern) and rebuild.
const STREET = {
  url: process.env.NEXT_PUBLIC_STREET_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
};
const SATELLITE = {
  url: process.env.NEXT_PUBLIC_SATELLITE_TILE_URL || "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community",
  maxZoom: 19,
  maxNativeZoom: 18, // detail ends around here in much of Nigeria: stretch the last level instead of showing blank tiles
};

/** The pin. A fixed SVG string (no user text in it). Anchored at its tip so the tip is the location. */
const PIN_ICON = L.divIcon({
  className: "cf-pin",
  html: '<svg viewBox="0 0 34 44" width="34" height="44" aria-hidden="true"><path d="M17 43C17 43 3 28 3 16a14 14 0 0 1 28 0c0 12-14 27-14 27Z" fill="#f2b705" stroke="#172235" stroke-width="2.5"/><circle cx="17" cy="16" r="5" fill="#172235"/></svg>',
  iconSize: [34, 44],
  iconAnchor: [17, 43],
});

// Same colours as the priority pills and map key in globals.css.
const COLORS: Record<string, string> = { critical: "#d64a3d", high: "#e0782b", medium: "#d59636", low: "#15966b" };

type Props = {
  points?: Pt[];
  pin?: { lat: number; lng: number } | null;
  /** The phone's GPS accuracy in metres. Drawn as a circle around the pin. */
  accuracy?: number | null;
  /** Called only when the PERSON places or drags the pin (not when GPS sets it). */
  onPick?: (p: { lat: number; lng: number }) => void;
  initialZoom?: number;
  onSelect?: (id: string) => void;
  selectedId?: string | null;
  height?: number;
};

const baseStyle = (p: Pt): L.CircleMarkerOptions => ({
  radius: 8 + Math.min(p.count, 10) * 1.5,
  color: "#fff",
  weight: 2,
  fillColor: COLORS[p.level] ?? COLORS.low,
  fillOpacity: 0.9,
});

/** Built from DOM nodes with textContent, never an HTML string: titles come from citizen text, so they must not be able to inject markup. */
function tip(p: Pt): HTMLElement {
  const el = document.createElement("div");
  const b = document.createElement("b"); b.textContent = p.label;
  const n = document.createElement("span"); n.textContent = `${p.count} report${p.count === 1 ? "" : "s"}`;
  el.append(b, n);
  if (p.agency) { const a = document.createElement("small"); a.textContent = p.agency; el.append(a); }
  return el;
}

export default function MapView({ points = [], pin = null, accuracy = null, onPick, initialZoom = 12, onSelect, selectedId = null, height = 420 }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef<L.LayerGroup | null>(null);
  const byId = useRef(new Map<string, { marker: L.CircleMarker; pt: Pt }>());
  const pinMarker = useRef<L.Marker | null>(null);
  const accCircle = useRef<L.Circle | null>(null);
  const ringLayer = useRef<L.Circle | null>(null);
  const streetLayer = useRef<L.TileLayer | null>(null);
  const satLayer = useRef<L.TileLayer | null>(null);
  const fromUser = useRef(false); // true while a pin change came from the person, so the map must not jump under their finger
  const [satellite, setSatellite] = useState(false);
  const pick = useRef(onPick);
  const select = useRef(onSelect);
  pick.current = onPick;
  select.current = onSelect;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current).setView([ILORIN_CENTER.lat, ILORIN_CENTER.lng], initialZoom);
    streetLayer.current = L.tileLayer(STREET.url, { maxZoom: STREET.maxZoom, attribution: STREET.attribution }).addTo(m);
    satLayer.current = L.tileLayer(SATELLITE.url, { maxZoom: SATELLITE.maxZoom, maxNativeZoom: SATELLITE.maxNativeZoom, attribution: SATELLITE.attribution });
    markers.current = L.layerGroup().addTo(m);
    m.on("click", (e) => {
      if (!pick.current) return;
      fromUser.current = true;
      pick.current({ lat: e.latlng.lat, lng: e.latlng.lng });
    });
    map.current = m;
    // The map sits in a responsive layout: tell Leaflet whenever its box changes size, or tiles go grey.
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
      markers.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current, street = streetLayer.current, sat = satLayer.current;
    if (!m || !street || !sat) return;
    if (satellite) { m.removeLayer(street); sat.addTo(m); sat.bringToBack(); }
    else { m.removeLayer(sat); street.addTo(m); street.bringToBack(); }
  }, [satellite]);

  useEffect(() => {
    const layer = markers.current;
    if (!layer) return;
    layer.clearLayers();
    byId.current.clear();
    for (const p of points) {
      const c = L.circleMarker([p.lat, p.lng], baseStyle(p));
      c.bindTooltip(tip(p), { className: "cf-tip", direction: "top" });
      c.on("click", () => select.current?.(p.id));
      layer.addLayer(c);
      byId.current.set(p.id, { marker: c, pt: p });
    }
    if (points.length && !onPick) {
      map.current?.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number])).pad(0.3), { maxZoom: 15 });
    }
  }, [points, onPick]);

  // Ring the picked issue (restyled whenever the points are rebuilt too) ...
  useEffect(() => {
    byId.current.forEach(({ marker, pt }, id) => {
      if (id === selectedId) { marker.setStyle({ color: "#172235", weight: 4 }); marker.bringToFront(); }
      else marker.setStyle(baseStyle(pt));
    });
  }, [selectedId, points]);

  // A dashed ring shows how far the true spot could be from the dot, so nobody reads a rough dot as exact.
  useEffect(() => {
    ringLayer.current?.remove();
    ringLayer.current = null;
    const hit = selectedId ? byId.current.get(selectedId) : null;
    const r = hit?.pt.radius;
    if (hit && map.current && r && r >= 15) {
      ringLayer.current = L.circle(hit.marker.getLatLng(), { radius: r, color: "#2b62c9", weight: 1.5, dashArray: "6 5", fillColor: "#3978e8", fillOpacity: 0.1, interactive: false }).addTo(map.current);
    }
  }, [selectedId, points]);

  // ... but only move the map when the choice itself changes, so changing a filter still fits all pins.
  useEffect(() => {
    const hit = selectedId ? byId.current.get(selectedId) : null;
    if (hit && map.current) map.current.setView(hit.marker.getLatLng(), Math.max(map.current.getZoom(), 14), { animate: true });
  }, [selectedId]);

  // The pin. Tapping or dragging it is a person choosing a spot; GPS setting it is the phone's guess.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!pin) {
      pinMarker.current?.remove(); pinMarker.current = null;
      accCircle.current?.remove(); accCircle.current = null;
      return;
    }
    const ll: L.LatLngExpression = [pin.lat, pin.lng];
    if (!pinMarker.current) {
      const mk = L.marker(ll, { icon: PIN_ICON, draggable: Boolean(pick.current), keyboard: false, autoPan: true, title: "Reported location" }).addTo(m);
      mk.on("dragend", () => {
        const p = mk.getLatLng();
        fromUser.current = true;
        pick.current?.({ lat: p.lat, lng: p.lng });
      });
      pinMarker.current = mk;
    } else {
      pinMarker.current.setLatLng(ll);
    }

    if (accuracy && accuracy > 0) {
      if (!accCircle.current) accCircle.current = L.circle(ll, { radius: accuracy, color: "#2b62c9", weight: 1.5, fillColor: "#3978e8", fillOpacity: 0.14, interactive: false }).addTo(m);
      else { accCircle.current.setLatLng(ll); accCircle.current.setRadius(accuracy); }
    } else {
      accCircle.current?.remove(); accCircle.current = null;
    }

    if (fromUser.current) {
      // The person placed it. Leave the map alone so it does not slide under their finger, except: the very first
      // coarse tap from a zoomed-out map zooms in once, so the next adjustment can be precise.
      fromUser.current = false;
      if (m.getZoom() < 16) m.setView(ll, 17);
      else if (!m.getBounds().pad(-0.1).contains(ll)) m.panTo(ll);
    } else {
      // GPS (or first load): frame the fix. A tighter fix earns a closer zoom.
      const z = !accuracy ? 16 : accuracy <= 30 ? 18 : accuracy <= 100 ? 17 : 16;
      m.setView(ll, Math.max(m.getZoom(), z));
    }
  }, [pin, accuracy]);

  return (
    <div className="map-wrap">
      <div ref={el} className="map-box" style={{ ["--h" as string]: `${height}px` }} role="application" aria-label="Map" />
      <button type="button" className="map-layer-btn" aria-pressed={satellite} onClick={() => setSatellite((v) => !v)}>
        {satellite ? "Street map" : "Satellite"}
      </button>
    </div>
  );
}
