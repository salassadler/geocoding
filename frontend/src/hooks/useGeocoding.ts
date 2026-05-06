import { useState, useEffect } from "react";
import { useDebounce } from "./useDebounce.js";
import type { ZipResult, ReverseResult } from "../types.js";

export function useSearch(query: string) {
  const [results, setResults] = useState<ZipResult[]>([]);
  const [loading, setLoading] = useState(false);
  const debouncedQuery = useDebounce(query, 300);

  useEffect(() => {
    if (debouncedQuery.trim().length < 2) return;

    let cancelled = false;
    setLoading(true);

    fetch(`/api/geocode/search?q=${encodeURIComponent(debouncedQuery)}&limit=8`)
      .then((r) => r.json())
      .then((data: ZipResult[]) => {
        if (!cancelled) setResults(data);
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  // Derive: if the query is too short, results are always empty — no setState needed
  return { results: debouncedQuery.trim().length < 2 ? [] : results, loading };
}

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<ReverseResult | null> {
  try {
    const res = await fetch(
      `/api/geocode/reverse?lat=${lat}&lng=${lng}`
    );
    if (!res.ok) return null;
    return (await res.json()) as ReverseResult;
  } catch {
    return null;
  }
}
