import { Role } from '../../core/models/user.model';

export interface SidenavItem {
  /** Translation key shown as the item label. */
  label: string;
  /** Material icon name. */
  icon: string;
  route: string;
  /** Roles that can see the item. */
  roles: readonly Role[];
}

const ALL_ROLES: readonly Role[] = [Role.DRIVER, Role.FLEET_MANAGER];

export const SIDENAV_ITEMS: readonly SidenavItem[] = [
  { label: 'menu.dashboard', icon: 'dashboard', route: '/dashboard', roles: ALL_ROLES },
  { label: 'menu.vehicles', icon: 'directions_car', route: '/vehicles', roles: ALL_ROLES },
  { label: 'menu.telemetry', icon: 'sensors', route: '/telemetry', roles: ALL_ROLES },
  { label: 'menu.incidents', icon: 'report_problem', route: '/incidents', roles: ALL_ROLES },
  { label: 'menu.inspections', icon: 'fact_check', route: '/inspections', roles: ALL_ROLES },
  { label: 'menu.maintenance', icon: 'build', route: '/maintenance', roles: ALL_ROLES },
  { label: 'menu.users', icon: 'group', route: '/users', roles: [Role.FLEET_MANAGER] },
];
