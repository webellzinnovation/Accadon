// Combined roles + custom staff permission bundles (owner update 2027-01-01).
// Pure model; DB wiring (user_roles / staff_roles tables) is next phase.
export type BaseRole = 'superadmin'|'academy_admin'|'organizer'|'coach'|'umpire'|'family'|'player'|'parent';
export type Category = 'players'|'tournaments'|'entries'|'scores'|'fees'|'attendance'|'assessments'|'announcements'|'staff'|'settings';
export type Action = 'view'|'create'|'edit'|'delete';
export interface CategoryPermission { category: Category; view: boolean; create: boolean; edit: boolean; delete: boolean }
export interface StaffRoleBundle { name: string; roles: BaseRole[]; permissions: CategoryPermission[] }
export interface PersonAccess { roles: BaseRole[]; bundles: StaffRoleBundle[] }

const all = (category: Category): CategoryPermission => ({category, view:true, create:true, edit:true, delete:true});
const viewOnly = (category: Category): CategoryPermission => ({category, view:true, create:false, edit:false, delete:false});
const CATEGORIES: Category[] = ['players','tournaments','entries','scores','fees','attendance','assessments','announcements','staff','settings'];

/** Full permissions bundle, e.g. Coach+Admin. */
export function fullBundle(name: string, roles: BaseRole[]): StaffRoleBundle {
  return {name, roles, permissions: CATEGORIES.map(all)};
}
export const COACH_ADMIN_BUNDLE = fullBundle('Coach + Admin', ['coach','academy_admin']);
export const ORGANISER_COACH_BUNDLE = fullBundle('Organiser + Coach', ['organizer','coach']);
export const OPS_ONLY_BUNDLE: StaffRoleBundle = {name:'Operations only', roles:[], permissions:[
  all('players'), all('tournaments'), all('entries'), all('attendance'), all('announcements'),
  viewOnly('scores'), viewOnly('assessments')]};
export const FINANCE_ONLY_BUNDLE: StaffRoleBundle = {name:'Finance only', roles:[], permissions:[
  all('fees'), viewOnly('players'), viewOnly('tournaments')]};

const ROLE_DEFAULTS: Record<BaseRole, CategoryPermission[]> = {
  superadmin: CATEGORIES.map(all),
  academy_admin: CATEGORIES.map(all),
  organizer: [all('tournaments'), all('entries'), all('scores'), viewOnly('players'), all('announcements')],
  coach: [viewOnly('players'), viewOnly('tournaments'), all('attendance'), all('assessments'), viewOnly('scores')],
  umpire: [viewOnly('tournaments'), {category:'scores', view:true, create:true, edit:true, delete:false}],
  family: [viewOnly('tournaments'), viewOnly('announcements')],
  player: [viewOnly('tournaments'), viewOnly('scores')],
  parent: [viewOnly('tournaments'), viewOnly('announcements')],
};

/** One person, combined roles + bundles: permission is the union. */
export function can(access: PersonAccess, category: Category, action: Action): boolean {
  const grants: CategoryPermission[] = [
    ...access.roles.flatMap(r => ROLE_DEFAULTS[r] ?? []),
    ...access.bundles.flatMap(b => b.permissions),
    ...access.bundles.flatMap(b => b.roles.flatMap(r => ROLE_DEFAULTS[r] ?? [])),
  ];
  return grants.some(g => g.category === category && g[action]);
}
export function effectiveRoles(access: PersonAccess): BaseRole[] {
  return [...new Set([...access.roles, ...access.bundles.flatMap(b => b.roles)])];
}
