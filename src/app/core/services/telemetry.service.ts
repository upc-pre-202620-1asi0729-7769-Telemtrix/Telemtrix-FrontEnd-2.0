import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { PageResponse } from '../models/common.model';
import { RecordTelemetryRequest, Telemetry } from '../models/telemetry.model';

@Injectable({ providedIn: 'root' })
export class TelemetryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/telemetry`;

  /** POST /telemetry (DRIVER or FLEET_MANAGER). */
  record(request: RecordTelemetryRequest): Observable<Telemetry> {
    return this.http.post<Telemetry>(this.baseUrl, request);
  }

  /**
   * GET /telemetry/vehicle/{vehicleId}?page=&size= (both roles).
   * Newest first; page is zero-based and size must be between 1 and 100.
   */
  getByVehicle(vehicleId: number, page = 0, size = 20): Observable<PageResponse<Telemetry>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<Telemetry>>(`${this.baseUrl}/vehicle/${vehicleId}`, {
      params,
    });
  }

  /** GET /telemetry/vehicle/{vehicleId}/latest (both roles). Answers 404 when the vehicle has no readings. */
  getLatest(vehicleId: number): Observable<Telemetry> {
    return this.http.get<Telemetry>(`${this.baseUrl}/vehicle/${vehicleId}/latest`);
  }
}
