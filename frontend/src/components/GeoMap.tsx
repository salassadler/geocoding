import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { ZipResult, ReverseResult } from "../types.js";

// Fix Leaflet's default icon paths broken by bundlers.
// iconAnchor [12, 41] pins the bottom-tip of the 25×41 marker to the coordinate.
// Without explicit geometry, Vite can produce an offset between the pin tip and the map point.
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
  shadowAnchor: [13, 41],
});

interface MarkerData {
  lat: number;
  lng: number;
  label: string;
  type: "search" | "click";
}

interface FlyToProps {
  target: ZipResult | null;
}

/** Inner component — has access to the map instance */
function FlyToTarget({ target }: FlyToProps) {
  const map = useMap();
  const prevRef = useRef<ZipResult | null>(null);

  useEffect(() => {
    if (target && target !== prevRef.current) {
      map.flyTo([target.lat, target.lng], 12, { duration: 1.2 });
      prevRef.current = target;
    }
  }, [target, map]);

  return null;
}

interface ClickHandlerProps {
  onMapClick: (lat: number, lng: number) => void;
}

function MapClickHandler({ onMapClick }: ClickHandlerProps) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

interface Props {
  flyToTarget: ZipResult | null;
  onMapClick: (lat: number, lng: number) => void;
  clickPosition: { lat: number; lng: number } | null;
  reverseResult: ReverseResult | null;
  searchMarker: ZipResult | null;
}

export default function GeoMap({
  flyToTarget,
  onMapClick,
  clickPosition,
  reverseResult,
  searchMarker,
}: Props) {
  const markers: MarkerData[] = [];

  if (searchMarker) {
    markers.push({
      lat: searchMarker.lat,
      lng: searchMarker.lng,
      label: `${searchMarker.city}, ${searchMarker.state_id} ${searchMarker.zip}`,
      type: "search",
    });
  }

  // Place the marker at the exact click point (not the ZIP centroid).
  // The popup shows the resolved ZIP info; distance_km tells how far the centroid is.
  if (clickPosition) {
    const label = reverseResult
      ? `${reverseResult.city}, ${reverseResult.state_id} ${reverseResult.zip}\n${reverseResult.distance_km} km to ZIP centroid`
      : "Resolving…";
    markers.push({
      lat: clickPosition.lat,
      lng: clickPosition.lng,
      label,
      type: "click",
    });
  }

  return (
    <MapContainer
      center={[39.5, -98.35]}
      zoom={4}
      className="map-container"
      zoomControl={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <FlyToTarget target={flyToTarget} />
      <MapClickHandler onMapClick={onMapClick} />

      {markers.map((m) => (
        <Marker key={`${m.type}-${m.lat}-${m.lng}`} position={[m.lat, m.lng]}>
          <Popup>
            <div className="popup-content">
              {m.label.split("\n").map((line, i) => (
                <span key={i}>
                  {line}
                  {i < m.label.split("\n").length - 1 && <br />}
                </span>
              ))}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
