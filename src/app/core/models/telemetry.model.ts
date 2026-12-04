/** TelemetryResource. timestamp is an ISO-8601 UTC instant, for example "2023-10-27T12:00:00Z". */
export interface Telemetry {
  id: number;
  vehicleId: number;
  timestamp: string;
  latitude: number;
  longitude: number;
  /** km/h */
  speed: number;
  /** percent, 0-100 */
  fuelLevel: number;
  /** degrees Celsius, 0-200 */
  engineTemperature: number;
}

/** RecordTelemetryResource. When timestamp is omitted the server time is used. */
export interface RecordTelemetryRequest {
  vehicleId: number;
  timestamp?: string | null;
  latitude: number;
  longitude: number;
  speed: number;
  fuelLevel: number;
  engineTemperature: number;
}
