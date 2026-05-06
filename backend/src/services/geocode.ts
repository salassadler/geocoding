import type { IZipCodeRepository } from "../repositories/zipCode.js";
import type { ZipResult, ReverseResult } from "../types.js";
import { NotFoundError, ValidationError } from "../errors/index.js";

export class GeocodeService {
  constructor(private readonly repo: IZipCodeRepository) {}

  async search(rawQuery: string, limit: number): Promise<ZipResult[]> {
    const term = rawQuery
      .trim()
      .replace(/[\x00-\x1F\x7F]/g, "")
      .replace(/\s+/g, " ");

    if (term.length < 1) {
      throw new ValidationError("Search query must not be empty");
    }

    return this.repo.search(term, Math.min(Math.max(limit, 1), 50));
  }

  async reverse(lat: number, lng: number): Promise<ReverseResult> {
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new ValidationError("Coordinates out of valid range");
    }

    const result = await this.repo.findNearest(lat, lng);
    if (!result) {
      throw new NotFoundError("No ZIP code found near these coordinates");
    }

    return result;
  }
}
