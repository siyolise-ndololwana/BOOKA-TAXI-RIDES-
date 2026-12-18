import { useEffect, useRef, useState, type FormEvent } from "react";
import { MapPin, Search, X, LoaderCircle, Crosshair } from "lucide-react";

type LeafletMap = {
  setView: (coords: [number, number], zoom: number) => LeafletMap;
  on: (event: string, callback: (event: { latlng: { lat: number; lng: number } }) => void) => void;
  remove: () => void;
  invalidateSize?: () => void;
};
type LeafletMarker = { setLatLng: (coords: [number, number]) => LeafletMarker; addTo: (map: LeafletMap) => LeafletMarker };
type LeafletApi = {
  map: (element: HTMLElement) => LeafletMap;
  tileLayer: (url: string, options: Record<string, unknown>) => { addTo: (map: LeafletMap) => void };
  marker: (coords: [number, number]) => LeafletMarker;
};
declare global { interface Window { L?: LeafletApi } }

type SearchResult = { display_name: string; lat: string; lon: string };

type Props = {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onCoordinatesChange?: (value: { latitude: number; longitude: number } | null) => void;
  coordinates?: { latitude: number; longitude: number } | null;
};

let leafletPromise: Promise<void> | null = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (!leafletPromise) {
    leafletPromise = new Promise((resolve, reject) => {
      if (!document.querySelector('link[data-booka-leaflet]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        link.dataset['bookaLeaflet'] = "true";
        document.head.appendChild(link);
      }
      const existing = document.querySelector<HTMLScriptElement>('script[data-booka-leaflet]');
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("The map library could not be loaded.")), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;
      script.dataset['bookaLeaflet'] = "true";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("The map library could not be loaded. Check your internet connection."));
      document.body.appendChild(script);
    });
  }
  return leafletPromise;
}

export function LocationPicker({ label, value, placeholder, onChange, onCoordinatesChange, coordinates }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [mapError, setMapError] = useState("");
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
  const selectedRef = useRef<{ lat: number; lon: number } | null>(null);

  useEffect(() => {
    if (!open || !mapElement.current) return;
    let cancelled = false;
    void loadLeaflet().then(() => {
      if (cancelled || !mapElement.current || !window.L) return;
      const L = window.L;
      const initial = coordinates ? [coordinates.latitude, coordinates.longitude] as [number, number] : [-32.78, 26.63] as [number, number];
      const map = L.map(mapElement.current).setView(initial, coordinates ? 14 : 7);
      if (coordinates) { selectedRef.current = { lat: coordinates.latitude, lon: coordinates.longitude }; markerRef.current = L.marker(initial).addTo(map); }
      mapRef.current = map;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      map.on("click", (event) => {
        selectedRef.current = { lat: event.latlng.lat, lon: event.latlng.lng };
        if (markerRef.current) markerRef.current.setLatLng([event.latlng.lat, event.latlng.lng]);
        else markerRef.current = L.marker([event.latlng.lat, event.latlng.lng]).addTo(map);
        void fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${event.latlng.lat}&lon=${event.latlng.lng}`)
          .then((response) => response.ok ? response.json() : Promise.reject(new Error("Address lookup failed.")))
          .then((data: { display_name?: string }) => { if (data.display_name) setQuery(data.display_name); })
          .catch(() => setQuery(`${event.latlng.lat.toFixed(5)}, ${event.latlng.lng.toFixed(5)}`));
      });
      window.setTimeout(() => map.invalidateSize?.(), 100);
    }).catch((error: unknown) => setMapError(error instanceof Error ? error.message : "Map unavailable."));
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [open]);

  async function searchPlaces(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setMapError("");
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=za&q=${encodeURIComponent(query.trim())}`, {
        headers: { "Accept-Language": "en" },
      });
      if (!response.ok) throw new Error("Location search is temporarily unavailable.");
      setResults(await response.json() as SearchResult[]);
    } catch (error) {
      setMapError(error instanceof Error ? error.message : "Location search failed.");
    } finally {
      setLoading(false);
    }
  }

  function chooseResult(result: SearchResult) {
    const lat = Number(result.lat);
    const lon = Number(result.lon);
    selectedRef.current = { lat, lon };
    setQuery(result.display_name);
    setResults([]);
    if (window.L && mapRef.current) {
      mapRef.current.setView([lat, lon], 14);
      if (markerRef.current) markerRef.current.setLatLng([lat, lon]);
      else markerRef.current = window.L.marker([lat, lon]).addTo(mapRef.current);
    }
  }

  function confirmLocation() {
    if (!query.trim()) return;
    onChange(query.trim());
    onCoordinatesChange?.(selectedRef.current ? { latitude: selectedRef.current.lat, longitude: selectedRef.current.lon } : null);
    setOpen(false);
  }

  return (
    <>
      <button type="button" className="location-map-trigger" onClick={() => { setQuery(value); setMapError(""); setOpen(true); }}>
        <MapPin size={15} /> {value || placeholder} <span>Choose on map</span>
      </button>
      {open && (
        <div className="location-picker-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
          <section className="location-picker-dialog" role="dialog" aria-modal="true" aria-label={`Choose ${label.toLowerCase()} location`}>
            <header className="location-picker-heading">
              <div><span>BOOKA MAP</span><h3>Choose your {label.toLowerCase()}</h3></div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close map"><X size={19}/></button>
            </header>
            <form className="location-picker-search" onSubmit={searchPlaces}>
              <Search size={17}/>
              <input value={query} onChange={(event) => { setQuery(event.target.value); selectedRef.current = null; }} placeholder="Search a town, suburb, street or landmark" aria-label="Search for a place"/>
              <button type="submit" disabled={loading}>{loading ? <LoaderCircle className="spin" size={17}/> : "Search"}</button>
            </form>
            {results.length > 0 && <div className="location-picker-results">{results.map((result) => <button type="button" key={result.lat + result.lon} onClick={() => chooseResult(result)}><MapPin size={15}/><span>{result.display_name}</span></button>)}</div>}
            <div className="location-picker-map" ref={mapElement}/>
            <p className="location-picker-hint"><Crosshair size={14}/> Tap the map to drop a pin, or search for an address above. You can zoom and move around the map.</p>
            {mapError && <p className="location-picker-error" role="alert">{mapError}</p>}
            <footer><button type="button" className="location-picker-cancel" onClick={() => setOpen(false)}>Cancel</button><button type="button" className="location-picker-confirm" onClick={confirmLocation} disabled={!query.trim()}>Use this location</button></footer>
            <small>Map data &copy; OpenStreetMap contributors. Address search by Nominatim.</small>
          </section>
        </div>
      )}
    </>
  );
}
