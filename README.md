# Geocoding

A full-stack geocoding microservice built with **Fastify**, **PostgreSQL + PostGIS**, and **React + Leaflet**.

- **Search** any US city name or ZIP code with live autocomplete
- **Click anywhere** on the map to resolve that point to the nearest ZIP code
- Search and map stay in sync — selecting a result flies the map there; clicking the map clears the search

---

## Prerequisites

- [Docker](https://www.docker.com/) (for PostgreSQL + PostGIS)
- [Node.js](https://nodejs.org/) v18+

---

## Setup

### 1. Start the database

```bash
docker compose up -d
```

Wait a few seconds for Postgres to be ready (the container runs a healthcheck).

### 2. Install backend dependencies & seed data

```bash
cd backend
npm install
npm run seed
```

`npm run seed` does everything automatically:
1. Downloads the [GeoNames US postal code dataset](https://download.geonames.org/export/zip/) (~33 k records) — **no manual download required**
2. Creates the `zip_codes` table with PostGIS geometry support
3. Bulk-inserts all records and builds the spatial index

The downloaded file (`US.txt`) is excluded from the repository via `.gitignore` — it is fetched fresh on first seed. The script is idempotent and safe to re-run.

### 3. Start both services

From the project root:

```bash
cd ..   # back to /geocoding
npm install
npm run dev
```

This starts the API on **http://localhost:3001** and the UI on **http://localhost:5173** in one terminal using `concurrently`.

Alternatively, start them separately:
```bash
cd backend && npm run dev   # API on :3001
cd frontend && npm run dev  # UI on :5173
```

---

## API Documentation

Interactive Swagger UI: **http://localhost:3001/docs**
OpenAPI JSON spec: **http://localhost:3001/docs/json**

## API Reference

### `GET /api/geocode/search`

Search by city name or ZIP code prefix.

| Parameter | Type   | Required | Description                  |
|-----------|--------|----------|------------------------------|
| `q`       | string | yes      | Search term (min 2 chars)    |
| `limit`   | number | no       | Max results (default 10, max 50) |

**Example:** `GET /api/geocode/search?q=Austin&limit=5`

```json
[
  { "zip": "73301", "city": "Austin", "state_id": "TX", "state_name": "Texas", "lat": 30.27, "lng": -97.74 },
  ...
]
```

### `GET /api/geocode/reverse`

Resolve a coordinate pair to the nearest ZIP code.

| Parameter | Type   | Required | Description |
|-----------|--------|----------|-------------|
| `lat`     | number | yes      | Latitude    |
| `lng`     | number | yes      | Longitude   |

**Example:** `GET /api/geocode/reverse?lat=40.7128&lng=-74.0060`

```json
{
  "zip": "10007",
  "city": "New York City",
  "state_id": "NY",
  "state_name": "New York",
  "lat": 40.71,
  "lng": -74.01,
  "distance_km": 0.42
}
```

---

## Health Endpoints

| Endpoint | Purpose |
|---|---|
| `GET /health/live` | Liveness probe — is the process running? |
| `GET /health/ready` | Readiness probe — is the database reachable? |

## Key Technical Decisions

### PostgreSQL + PostGIS over SQLite

The data is inherently geographic. PostGIS enables the `<->` KNN operator for nearest-neighbour reverse geocoding backed by a GiST spatial index — a single clean query instead of a full-table scan + Haversine calculation in application code. Docker Compose makes the setup reproducible without requiring a local Postgres install.

### Fastify over Express

Fastify's schema-first routing validates and serializes request/response shapes at the framework level, catching bad input before it reaches handler code. It's also meaningfully faster for high-throughput JSON APIs. The plugin system is a clean fit for a microservice that will grow by adding more route plugins.

### React + Vite over Next.js

The backend is a separate Node service (as required), so Next.js API routes would duplicate it and add two servers to manage. Vite's dev proxy forwards `/api` requests to Fastify with zero configuration, keeping frontend and backend cleanly separated.

### Leaflet + OpenStreetMap over Mapbox/Google Maps

Open-source, no API key, no usage limits. `react-leaflet` provides idiomatic React hooks (`useMap`, `useMapEvents`) for driving the map from state. OSM tiles are sufficient quality for a ZIP-code resolution demo.

### GeoNames dataset

Public domain, no registration or API key required. The `US.zip` is downloaded once and cached locally; the seed script is idempotent.

---

## What I'd Do Differently With More Time

- **Pagination & fuzzy search** — the search endpoint currently uses `ILIKE prefix%`; a production system would use `pg_trgm` trigram indexes or a dedicated search engine (e.g. Typesense) for ranked, typo-tolerant results.
- **Proper error boundary** — the frontend has no React error boundary; network failures currently fail silently.
- **Rate limiting** — add `@fastify/rate-limit` to the API.
- **Tests** — backend route integration tests with `tap` or `vitest`, and React Testing Library tests for the autocomplete keyboard behaviour.
- **County/neighborhood data** — the GeoNames dataset includes only ZIP centroids; a real geocoding service would use polygon boundaries.
- **CI/CD** — a GitHub Actions workflow running `tsc`, lint, and tests on every push.
