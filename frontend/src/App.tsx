import { useState, useCallback } from "react";
import SearchBar from "./components/SearchBar.js";
import GeoMap from "./components/GeoMap.js";
import { reverseGeocode } from "./hooks/useGeocoding.js";
import type { ZipResult, ReverseResult } from "./types.js";
import "./App.css";

export default function App() {
  const [searchMarker, setSearchMarker] = useState<ZipResult | null>(null);
  const [clickPosition, setClickPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [reverseResult, setReverseResult] = useState<ReverseResult | null>(null);
  const [reversing, setReversing] = useState(false);
  // Incrementing this value remounts SearchBar (via key prop), resetting its state cleanly
  const [clearKey, setClearKey] = useState(0);

  const handleSearchSelect = useCallback((result: ZipResult) => {
    setSearchMarker(result);
    setReverseResult(null);
    setClickPosition(null);
  }, []);

  const handleMapClick = useCallback(async (lat: number, lng: number) => {
    setReversing(true);
    setSearchMarker(null);
    setClickPosition({ lat, lng });
    setClearKey((k) => k + 1);

    const result = await reverseGeocode(lat, lng);
    setReverseResult(result);
    setReversing(false);
  }, []);

  const activeLocation = reverseResult ?? searchMarker;

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-icon">📍</span>
            <span className="logo-text">Geocoding</span>
          </div>
          <div className="search-wrap">
            <SearchBar
              key={clearKey}
              onSelect={handleSearchSelect}
            />
          </div>
        </div>
      </header>

      <main className="app-main">
        {reversing && (
          <div className="status-bar reversing">Resolving location...</div>
        )}
        {activeLocation && !reversing && (
          <div className="status-bar result">
            <span className="status-pin">📍</span>
            <span>
              <strong>
                {activeLocation.city}, {activeLocation.state_id}
              </strong>{" "}
              &mdash; ZIP {activeLocation.zip}
              {reverseResult && (
                <span className="status-distance">
                  {" "}
                  ({reverseResult.distance_km} km from click)
                </span>
              )}
            </span>
          </div>
        )}
        <GeoMap
          flyToTarget={searchMarker}
          onMapClick={handleMapClick}
          clickPosition={clickPosition}
          reverseResult={reverseResult}
          searchMarker={searchMarker}
        />
      </main>
    </div>
  );
}
