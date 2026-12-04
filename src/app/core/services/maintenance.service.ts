import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  MaintenanceOrder,
  MaintenanceStatus,
  ScheduleMaintenanceOrderRequest,
  UpdateMaintenanceOrderStatusRequest,
} from '../models/maintenance-order.model';

@Injectable({ providedIn: 'root' })
export class MaintenanceService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/maintenance-orders`;

  /** POST /maintenance-orders (FLEET_MANAGER). The order starts as PENDING. */
  create(request: ScheduleMaintenanceOrderRequest): Observable<MaintenanceOrder> {
    return this.http.post<MaintenanceOrder>(this.baseUrl, request);
  }

  /** GET /maintenance-orders (both roles). */
  getAll(): Observable<MaintenanceOrder[]> {
    return this.http.get<MaintenanceOrder[]>(this.baseUrl);
  }

  /** GET /maintenance-orders?status= (both roles). */
  getByStatus(status: MaintenanceStatus): Observable<MaintenanceOrder[]> {
    const params = new HttpParams().set('status', status);
    return this.http.get<MaintenanceOrder[]>(this.baseUrl, { params });
  }

  /** GET /maintenance-orders/{id} (both roles). */
  getById(id: number): Observable<MaintenanceOrder> {
    return this.http.get<MaintenanceOrder>(`${this.baseUrl}/${id}`);
  }

  /**
   * PATCH /maintenance-orders/{id}/status (FLEET_MANAGER).
   * IN_PROGRESS sends the vehicle to maintenance; COMPLETED returns it to service.
   * Invalid transitions answer 422.
   */
  updateStatus(id: number, status: MaintenanceStatus): Observable<MaintenanceOrder> {
    const body: UpdateMaintenanceOrderStatusRequest = { status };
    return this.http.patch<MaintenanceOrder>(`${this.baseUrl}/${id}/status`, body);
  }
}
