import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { MessageResponse } from '../models/common.model';
import {
  ChangeVehicleStatusRequest,
  CreateVehicleRequest,
  UpdateVehicleRequest,
  Vehicle,
  VehicleStatus,
} from '../models/vehicle.model';

@Injectable({ providedIn: 'root' })
export class VehicleService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/vehicles`;

  /** GET /vehicles (both roles). */
  getAll(): Observable<Vehicle[]> {
    return this.http.get<Vehicle[]>(this.baseUrl);
  }

  /** GET /vehicles?status= (both roles). */
  getByStatus(status: VehicleStatus): Observable<Vehicle[]> {
    const params = new HttpParams().set('status', status);
    return this.http.get<Vehicle[]>(this.baseUrl, { params });
  }

  /** GET /vehicles/{id} (both roles). */
  getById(id: number): Observable<Vehicle> {
    return this.http.get<Vehicle>(`${this.baseUrl}/${id}`);
  }

  /** POST /vehicles (FLEET_MANAGER). */
  create(request: CreateVehicleRequest): Observable<Vehicle> {
    return this.http.post<Vehicle>(this.baseUrl, request);
  }

  /** PUT /vehicles/{id} (FLEET_MANAGER). The odometer cannot decrease. */
  update(id: number, request: UpdateVehicleRequest): Observable<Vehicle> {
    return this.http.put<Vehicle>(`${this.baseUrl}/${id}`, request);
  }

  /** DELETE /vehicles/{id} (FLEET_MANAGER). */
  delete(id: number): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.baseUrl}/${id}`);
  }

  /** PATCH /vehicles/{id}/status (FLEET_MANAGER). Moving to the current status is rejected (422). */
  changeStatus(id: number, status: VehicleStatus): Observable<Vehicle> {
    const body: ChangeVehicleStatusRequest = { status };
    return this.http.patch<Vehicle>(`${this.baseUrl}/${id}/status`, body);
  }
}
