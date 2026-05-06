export interface ZipResult {
  zip: string;
  city: string;
  state_id: string;
  state_name: string;
  lat: number;
  lng: number;
}

export interface ReverseResult extends ZipResult {
  distance_km: number;
}
