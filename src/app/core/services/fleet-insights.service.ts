import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Observable, forkJoin, map } from 'rxjs';

import { Incident, IncidentStatus } from '../models/incident.model';
import { Inspection } from '../models/inspection.model';
import { MaintenanceOrder, MaintenanceStatus } from '../models/maintenance-order.model';
import { Vehicle } from '../models/vehicle.model';
import { IncidentService } from './incident.service';
import { InspectionService } from './inspection.service';
import { MaintenanceService } from './maintenance.service';
import { VehicleService } from './vehicle.service';

/**
 * Everything the app knows about one vehicle, across the modules that touch it.
 * Nothing here is inferred: an incident is open, in maintenance or resolved only because
 * a fleet manager made it so (the status comes from the backend).
 */
export interface VehicleInsight {
  vehicle: Vehicle;
  incidents: Incident[];
  inspections: Inspection[];
  orders: MaintenanceOrder[];
  /** Incidents that are not resolved (open or in maintenance). */
  activeIncidents: Incident[];
  /** Reported by drivers and waiting for the fleet manager to act on them. */
  openIncidents: Incident[];
  failedInspections: Inspection[];
  openOrders: number;
  needsAttention: boolean;
}

export interface FleetSnapshot {
  vehicles: Vehicle[];
  incidents: Incident[];
  inspections: Inspection[];
  orders: MaintenanceOrder[];
  insights: VehicleInsight[];
  openIncidentCount: number;
  activeIncidentCount: number;
  resolvedIncidentCount: number;
}

export function buildInsight(
  vehicle: Vehicle,
  incidents: Incident[],
  inspections: Inspection[],
  orders: MaintenanceOrder[],
): VehicleInsight {
  const openIncidents = incidents.filter((incident) => incident.status === IncidentStatus.OPEN);
  return {
    vehicle,
    incidents,
    inspections,
    orders,
    activeIncidents: incidents.filter((incident) => incident.status !== IncidentStatus.RESOLVED),
    openIncidents,
    failedInspections: inspections.filter((inspection) => inspection.hasFailures),
    openOrders: orders.filter((order) => order.status !== MaintenanceStatus.COMPLETED).length,
    needsAttention: openIncidents.length > 0,
  };
}

/** Names of the failed items of an inspection, comma separated. */
export function failedItemNames(inspection: Inspection): string {
  return inspection.items
    .filter((item) => item.status === 'FAIL')
    .map((item) => item.name)
    .join(', ');
}

/**
 * Query params that open "Schedule maintenance" pre-filled from an incident. Carrying incidentId makes the
 * maintenance form link the new order to that incident once it is created.
 */
export function maintenanceParamsForIncident(
  incident: Incident,
  translate: TranslateService,
): Record<string, string> {
  return {
    vehicleId: String(incident.vehicleId),
    type: 'CORRECTIVE',
    description: translate.instant('links.fromIncident', { text: incident.description }).slice(0, 500),
    incidentId: String(incident.id),
  };
}

/** Same for a failed inspection (no incident to link). */
export function maintenanceParamsForInspection(
  inspection: Inspection,
  translate: TranslateService,
): Record<string, string> {
  return {
    vehicleId: String(inspection.vehicleId),
    type: 'CORRECTIVE',
    description: translate
      .instant('links.fromInspection', { items: failedItemNames(inspection) })
      .slice(0, 500),
  };
}

/** Loads vehicles, incidents, inspections and maintenance orders and relates them by vehicle. */
@Injectable({ providedIn: 'root' })
export class FleetInsightsService {
  private readonly vehicleService = inject(VehicleService);
  private readonly incidentService = inject(IncidentService);
  private readonly inspectionService = inject(InspectionService);
  private readonly maintenanceService = inject(MaintenanceService);

  load(): Observable<FleetSnapshot> {
    return forkJoin({
      vehicles: this.vehicleService.getAll(),
      incidents: this.incidentService.getAll(),
      inspections: this.inspectionService.getAll(),
      orders: this.maintenanceService.getAll(),
    }).pipe(
      map(({ vehicles, incidents, inspections, orders }) => ({
        vehicles,
        incidents,
        inspections,
        orders,
        insights: vehicles.map((vehicle) =>
          buildInsight(
            vehicle,
            incidents.filter((item) => item.vehicleId === vehicle.id),
            inspections.filter((item) => item.vehicleId === vehicle.id),
            orders.filter((item) => item.vehicleId === vehicle.id),
          ),
        ),
        openIncidentCount: incidents.filter((i) => i.status === IncidentStatus.OPEN).length,
        activeIncidentCount: incidents.filter((i) => i.status !== IncidentStatus.RESOLVED).length,
        resolvedIncidentCount: incidents.filter((i) => i.status === IncidentStatus.RESOLVED).length,
      })),
    );
  }
}
