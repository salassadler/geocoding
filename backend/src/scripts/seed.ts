/**
 * Seed script — downloads the GeoNames US postal code dataset and loads it
 * into PostgreSQL with PostGIS geometry.
 *
 * Source: https://download.geonames.org/export/zip/ (public domain)
 * Format: tab-separated, columns defined in GeoNames readme.
 *
 * Usage:  npm run seed
 * Idempotent — safe to re-run, truncates before inserting.
 */

import { createWriteStream, createReadStream } from "fs";
import { unlink, access } from "fs/promises";
import { pipeline } from "stream/promises";
import path from "path";
import { fileURLToPath } from "url";
import { createInterface } from "readline";
import AdmZip from "adm-zip";
import pg from "pg";

const { Pool } = pg;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ZIP_PATH = path.join(__dirname, "US.zip");
const TSV_PATH = path.join(__dirname, "US.txt");

// GeoNames US postal codes — public domain, no auth required
const GEONAMES_URL = "https://download.geonames.org/export/zip/US.zip";

// GeoNames column indices (0-based, tab-separated)
// country_code, postal_code, place_name, admin_name1, admin_code1,
// admin_name2, admin_code2, admin_name3, admin_code3, latitude, longitude, accuracy
const COL_ZIP = 1;
const COL_CITY = 2;
const COL_STATE_NAME = 3;
const COL_STATE_ID = 4;
const COL_LAT = 9;
const COL_LNG = 10;

async function fileExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function download(url: string, dest: string): Promise<void> {
  console.log(`Downloading ${url} ...`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed: ${res.status} ${res.statusText}`);
  if (!res.body) throw new Error("Empty response body");
  await pipeline(
    res.body as unknown as NodeJS.ReadableStream,
    createWriteStream(dest)
  );
  console.log("Download complete.");
}

async function extractTsv(zipPath: string, outDir: string): Promise<void> {
  console.log("Extracting US.txt...");
  const zip = new AdmZip(zipPath);
  const entry = zip.getEntry("US.txt");
  if (!entry) throw new Error("US.txt not found in archive");
  zip.extractEntryTo(entry, outDir, false, true);
}

async function seed() {
  // 1. Download & extract if needed
  if (!(await fileExists(TSV_PATH))) {
    if (!(await fileExists(ZIP_PATH))) {
      await download(GEONAMES_URL, ZIP_PATH);
    }
    await extractTsv(ZIP_PATH, __dirname);
    await unlink(ZIP_PATH).catch(() => {});
  } else {
    console.log("Dataset already present, skipping download.");
  }

  // 2. Connect to Postgres
  const pool = new Pool({
    connectionString:
      process.env.DATABASE_URL ||
      "postgresql://geocoding:geocoding@localhost:5432/geocoding",
  });
  const client = await pool.connect();

  try {
    // 3. Ensure PostGIS and table
    await client.query(`CREATE EXTENSION IF NOT EXISTS postgis`);
    await client.query(`
      CREATE TABLE IF NOT EXISTS zip_codes (
        zip        VARCHAR(10)   PRIMARY KEY,
        city       VARCHAR(180),
        state_id   VARCHAR(2),
        state_name VARCHAR(100),
        lat        NUMERIC(9,6),
        lng        NUMERIC(10,6),
        location   GEOMETRY(Point, 4326)
      )
    `);
    await client.query(`TRUNCATE TABLE zip_codes`);

    // 4. Stream TSV and bulk-insert in batches
    console.log("Inserting ZIP codes...");
    const BATCH_SIZE = 500;
    type Row = [string, string, string, string, string, string];
    let batch: Row[] = [];
    let total = 0;

    const flush = async (rows: Row[]) => {
      if (rows.length === 0) return;
      const placeholders = rows.map((_, i) => {
        const b = i * 6;
        // lat=$b+5, lng=$b+6 → geometry = MakePoint(lng, lat)
        return `($${b + 1},$${b + 2},$${b + 3},$${b + 4},$${b + 5}::float8,$${b + 6}::float8,ST_SetSRID(ST_MakePoint($${b + 6}::float8,$${b + 5}::float8),4326))`;
      });
      const values = rows.flat();
      await client.query(
        `INSERT INTO zip_codes(zip,city,state_id,state_name,lat,lng,location)
         VALUES ${placeholders.join(",")}
         ON CONFLICT (zip) DO NOTHING`,
        values
      );
    };

    const rl = createInterface({
      input: createReadStream(TSV_PATH, "utf8"),
      crlfDelay: Infinity,
    });

    for await (const line of rl) {
      if (!line.trim()) continue;
      const cols = line.split("\t");
      if (cols[0] !== "US") continue; // skip non-US rows (there shouldn't be any)

      const zip = cols[COL_ZIP]?.trim();
      const city = cols[COL_CITY]?.trim() ?? "";
      const stateName = cols[COL_STATE_NAME]?.trim() ?? "";
      const stateId = cols[COL_STATE_ID]?.trim() ?? "";
      const lat = parseFloat(cols[COL_LAT]);
      const lng = parseFloat(cols[COL_LNG]);

      if (!zip || isNaN(lat) || isNaN(lng)) continue;

      batch.push([zip, city, stateId, stateName, String(lat), String(lng)]);

      if (batch.length >= BATCH_SIZE) {
        await flush(batch);
        total += batch.length;
        batch = [];
        process.stdout.write(`\r  ${total.toLocaleString()} rows inserted...`);
      }
    }

    if (batch.length > 0) {
      await flush(batch);
      total += batch.length;
    }

    // 5. Indexes — created after bulk insert for maximum speed
    console.log(`\nBuilding indexes...`);
    await client.query(
      `CREATE INDEX IF NOT EXISTS zip_location_gist ON zip_codes USING GIST(location)`
    );
    await client.query(
      `CREATE INDEX IF NOT EXISTS zip_city_idx ON zip_codes(city)`
    );

    console.log(`\nSeed complete. ${total.toLocaleString()} ZIP codes loaded.`);
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error("\nSeed failed:", err);
  process.exit(1);
});
