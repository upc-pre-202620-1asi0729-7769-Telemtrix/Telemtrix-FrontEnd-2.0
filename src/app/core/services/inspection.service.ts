import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { CreateInspectionRequest, Inspection } from '../models/inspection.model';

@Injectable({ providedIn: 'root' })
export class InspectionService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/inspections`;

  /** POST /inspections (DRIVER or FLEET_MANAGER). Item names must be unique. */
  create(request: CreateInspectionRequest): Observable<Inspection> {
    return this.http.post<Inspection>(this.baseUrl, request);
  }

  /** GET /inspections (both roles). Newest first. */
  getAll(): Observable<Inspection[]> {
    return this.http.get<Inspection[]>(this.baseUrl);
  }

  /** GET /inspections?vehicleId= (both roles). Newest first. */
  getByVehicle(vehicleId: number): Observable<Inspection[]> {
    const params = new HttpParams().set('vehicleId', vehicleId);
    return this.http.get<Inspection[]>(this.baseUrl, { params });
  }

  /** GET /inspections/{id} (both roles). */
  getById(id: number): Observable<Inspection> {
    return this.http.get<Inspection>(`${this.baseUrl}/${id}`);
  }
}
