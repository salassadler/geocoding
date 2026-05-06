import { describe, it, expect, vi } from "vitest";
import { GeocodeService } from "../geocode.js";
import { ValidationError, NotFoundError } from "../../errors/index.js";
import type { IZipCodeRepository } from "../../repositories/zipCode.js";
import type { ZipResult, ReverseResult } from "../../types.js";

// ── Mock implementations ─────────────────────────────────────────────────────
// No database, no Docker, no network — pure in-memory objects.
// This is the payoff for building against the IZipCodeRepository interface.

const mockZip: ZipResult = {
  zip: "10007",
  city: "New York City",
  state_id: "NY",
  state_name: "New York",
  lat: 40.71,
  lng: -74.01,
};

class MockRepository implements IZipCodeRepository {
  async search(): Promise<ZipResult[]> {
    return [mockZip];
  }
  async findNearest(): Promise<ReverseResult> {
    return { ...mockZip, distance_km: 0.5 };
  }
}

class EmptyRepository implements IZipCodeRepository {
  async search(): Promise<ZipResult[]> { return []; }
  async findNearest(): Promise<ReverseResult | null> { return null; }
}

// ── GeocodeService.search ────────────────────────────────────────────────────

describe("GeocodeService.search", () => {
  it("returns results for a valid query", async () => {
    const service = new GeocodeService(new MockRepository());
    const results = await service.search("New York", 10);
    expect(results).toHaveLength(1);
    expect(results[0].zip).toBe("10007");
  });

  it("throws ValidationError when query is empty after trim", async () => {
    const service = new GeocodeService(new MockRepository());
    await expect(service.search("   ", 10)).rejects.toBeInstanceOf(ValidationError);
  });

  it("strips control characters from the query", async () => {
    const repo = new MockRepository();
    const spy = vi.spyOn(repo, "search");
    const service = new GeocodeService(repo);
    await service.search("New\x00York", 10);
    expect(spy).toHaveBeenCalledWith("NewYork", expect.any(Number));
  });

  it("clamps limit to a maximum of 50", async () => {
    const repo = new MockRepository();
    const spy = vi.spyOn(repo, "search");
    const service = new GeocodeService(repo);
    await service.search("Austin", 999);
    expect(spy).toHaveBeenCalledWith("Austin", 50);
  });

  it("clamps limit to a minimum of 1", async () => {
    const repo = new MockRepository();
    const spy = vi.spyOn(repo, "search");
    const service = new GeocodeService(repo);
    await service.search("Austin", 0);
    expect(spy).toHaveBeenCalledWith("Austin", 1);
  });
});

// ── GeocodeService.reverse ───────────────────────────────────────────────────

describe("GeocodeService.reverse", () => {
  it("returns the nearest ZIP for valid coordinates", async () => {
    const service = new GeocodeService(new MockRepository());
    const result = await service.reverse(40.71, -74.01);
    expect(result.zip).toBe("10007");
    expect(result.distance_km).toBe(0.5);
  });

  it("throws ValidationError for latitude above 90", async () => {
    const service = new GeocodeService(new MockRepository());
    await expect(service.reverse(91, 0)).rejects.toBeInstanceOf(ValidationError);
  });

  it("throws ValidationError for latitude below -90", async () => {
    const service = new GeocodeService(new MockRepository());
    await expect(service.reverse(-91, 0)).rejects.toBeInstanceOf(ValidationError);
  });

  it("throws ValidationError for longitude above 180", async () => {
    const service = new GeocodeService(new MockRepository());
    await expect(service.reverse(0, 181)).rejects.toBeInstanceOf(ValidationError);
  });

  it("throws ValidationError for NaN coordinates", async () => {
    const service = new GeocodeService(new MockRepository());
    await expect(service.reverse(NaN, 0)).rejects.toBeInstanceOf(ValidationError);
  });

  it("throws NotFoundError when repository returns null", async () => {
    const service = new GeocodeService(new EmptyRepository());
    await expect(service.reverse(40.71, -74.01)).rejects.toBeInstanceOf(NotFoundError);
  });
});
