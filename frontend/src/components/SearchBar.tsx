import { useState, useRef, useEffect, useCallback } from "react";
import { useSearch } from "../hooks/useGeocoding.js";
import type { ZipResult } from "../types.js";

interface Props {
  onSelect: (result: ZipResult) => void;
}

export default function SearchBar({ onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const { results, loading } = useSearch(query);

  const showDropdown = open && query.trim().length >= 2;

  const handleSelect = useCallback(
    (result: ZipResult) => {
      setQuery(`${result.city}, ${result.state_id} ${result.zip}`);
      setOpen(false);
      setActiveIndex(-1);
      onSelect(result);
    },
    [onSelect]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showDropdown) return;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, results.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
        break;
      case "Enter":
        if (activeIndex >= 0 && results[activeIndex]) {
          handleSelect(results[activeIndex]);
        }
        break;
      case "Escape":
        setOpen(false);
        setActiveIndex(-1);
        break;
    }
  };

  // Scroll active item into view
  useEffect(() => {
    if (activeIndex >= 0 && listRef.current) {
      const item = listRef.current.children[activeIndex] as HTMLElement;
      item?.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex]);

  return (
    <div className="search-bar">
      <div className="search-input-wrap">
        <span className="search-icon">🔍</span>
        <input
          ref={inputRef}
          type="text"
          className="search-input"
          placeholder="Search by city or ZIP code..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={handleKeyDown}
          aria-autocomplete="list"
          aria-controls="search-listbox"
          aria-activedescendant={
            activeIndex >= 0 ? `result-${activeIndex}` : undefined
          }
          autoComplete="off"
          spellCheck={false}
        />
        {loading && <span className="search-spinner" />}
        {query && (
          <button
            className="search-clear"
            onClick={() => {
              setQuery("");
              setOpen(false);
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
          >
            ✕
          </button>
        )}
      </div>

      {showDropdown && results.length > 0 && (
        <ul
          id="search-listbox"
          role="listbox"
          ref={listRef}
          className="search-dropdown"
        >
          {results.map((r, i) => (
            <li
              key={r.zip}
              id={`result-${i}`}
              role="option"
              aria-selected={i === activeIndex}
              className={`search-result${i === activeIndex ? " active" : ""}`}
              onMouseDown={() => handleSelect(r)}
              onMouseEnter={() => setActiveIndex(i)}
            >
              <span className="result-primary">
                {r.city}, <strong>{r.state_id}</strong>
              </span>
              <span className="result-secondary">{r.zip}</span>
            </li>
          ))}
        </ul>
      )}

      {showDropdown && !loading && results.length === 0 && (
        <div className="search-empty">No results for &ldquo;{query}&rdquo;</div>
      )}
    </div>
  );
}
