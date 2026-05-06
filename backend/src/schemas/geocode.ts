import { z } from "zod";

/**
 * Shared shape for a single ZIP code result.
 * Spread into both the search and reverse response schemas so any
 * field addition only needs to happen here.
 */
// z.coerce.number() handles PostgreSQL NUMERIC columns that pg returns as strings
export const zipResultShape = {
  zip: z.string(),
  city: z.string(),
  state_id: z.string(),
  state_name: z.string(),
  lat: z.coerce.number(),
  lng: z.coerce.number(),
};

export const searchSchema = {
  tags: ["geocode"],
  summary: "Search ZIP codes by city name or ZIP prefix",
  description: "Returns up to `limit` matching results, ZIP prefix matches ranked first.",
  querystring: z.object({
    q: z.string().min(1).describe("Search term — city name or ZIP code prefix"),
    limit: z.string().optional().describe("Max results (default 10, max 50)"),
  }),
  response: {
    200: z.array(z.object(zipResultShape)),
  },
};

export const reverseSchema = {
  tags: ["geocode"],
  summary: "Reverse geocode coordinates to nearest ZIP code",
  description: "Returns the nearest US ZIP code to the given coordinates, plus the distance to its centroid.",
  querystring: z.object({
    lat: z.string().describe("Latitude (-90 to 90)"),
    lng: z.string().describe("Longitude (-180 to 180)"),
  }),
  response: {
    200: z.object({
      ...zipResultShape,
      distance_km: z.coerce.number().describe("Distance from coordinates to ZIP centroid in km"),
    }),
    400: z.object({ error: z.string() }),
    404: z.object({ error: z.string() }),
  },
};
