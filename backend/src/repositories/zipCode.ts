import type { Pool } from "pg";
import type { ZipResult, ReverseResult } from "../types.js";

/**
 * The interface routes and services depend on.
 * The Postgres implementation can be swapped for a mock in tests
 * without touching any business logic.
 */
export interface IZipCodeRepository {
  search(term: string, limit: number): Promise<ZipResult[]>;
  findNearest(lat: number, lng: number): Promise<ReverseResult | null>;
}

export class PostgresZipCodeRepository implements IZipCodeRepository {
  constructor(private readonly pool: Pool) {}

  async search(term: string, limit: number): Promise<ZipResult[]> {
    const { rows } = await this.pool.query<ZipResult>(
      `
      SELECT zip, city, state_id, state_name,
             CAST(lat AS float) AS lat,
             CAST(lng AS float) AS lng
      FROM zip_codes
      WHERE zip ILIKE $1 OR city ILIKE $2
      ORDER BY
        CASE WHEN zip ILIKE $1 THEN 0 ELSE 1 END,
        city ASC
      LIMIT $3
      `,
      [`${term}%`, `${term}%`, limit]
    );
    return rows;
  }

  async findNearest(lat: number, lng: number): Promise<ReverseResult | null> {
    const { rows } = await this.pool.query<ReverseResult>(
      `
      SELECT zip, city, state_id, state_name,
             CAST(lat AS float) AS lat,
             CAST(lng AS float) AS lng,
             CAST(
               ROUND(
                 ST_Distance(
                   location::geography,
                   ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography
                 )::numeric / 1000, 2
               ) AS float
             ) AS distance_km
      FROM zip_codes
      ORDER BY location <-> ST_SetSRID(ST_MakePoint($2, $1), 4326)
      LIMIT 1
      `,
      [lat, lng]
    );
    return rows[0] ?? null;
  }
}
