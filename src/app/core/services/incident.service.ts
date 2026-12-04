import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { MessageResponse } from '../models/common.model';
import { CreateIncidentRequest, Incident, Severity } from '../models/incident.model';

@Injectable({ providedIn: 'root' })
export class IncidentService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/incidents`;

  /** POST /incidents (DRIVER or FLEET_MANAGER). */
  create(request: CreateIncidentRequest): Observable<Incident> {
    return this.http.post<Incident>(this.baseUrl, request);
  }

  /** GET /incidents?severity= (both roles). Newest first. */
  getAll(severity?: Severity): Observable<Incident[]> {
    let params = new HttpParams();
    if (severity) {
      params = params.set('severity', severity);
    }
    return this.http.get<Incident[]>(this.baseUrl, { params });
  }

  /** GET /incidents?vehicleId=&severity= (both roles). Newest first. */
  getByVehicle(vehicleId: number, severity?: Severity): Observable<Incident[]> {
    let params = new HttpParams().set('vehicleId', vehicleId);
    if (severity) {
      params = params.set('severity', severity);
    }
    return this.http.get<Incident[]>(this.baseUrl, { params });
  }

  /** GET /incidents/{id} (both roles). */
  getById(id: number): Observable<Incident> {
    return this.http.get<Incident>(`${this.baseUrl}/${id}`);
  }

  /** DELETE /incidents/{id} (FLEET_MANAGER). */
  delete(id: number): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.baseUrl}/${id}`);
  }

  /** PUT /incidents/{id}/maintenance-order (FLEET_MANAGER): links the order and moves it to IN_MAINTENANCE. */
  assignMaintenanceOrder(id: number, maintenanceOrderId: number): Observable<Incident> {
    return this.http.put<Incident>(`${this.baseUrl}/${id}/maintenance-order`, { maintenanceOrderId });
  }

  /** PATCH /incidents/{id}/resolve (FLEET_MANAGER): marks it as solved. Nothing resolves incidents by itself. */
  resolve(id: number): Observable<Incident> {
    return this.http.patch<Incident>(`${this.baseUrl}/${id}/resolve`, {});
  }
}
