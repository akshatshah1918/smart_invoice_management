/**
 * Centralized Role Configuration
 *
 * Single source of truth for all role-related display metadata.
 * To add a new role, simply add a new entry to the RoleKey enum
 * and a corresponding entry in ROLE_CONFIG.
 */

export enum RoleKey {
    SUPER_ADMIN = 'SUPER_ADMIN',
    ADMIN = 'ADMIN',
    EMPLOYEE = 'EMPLOYEE',
}

type RoleConfig = {
    /** Title shown in the dashboard topbar */
    dashboardTitle: string;
    /** Human-readable label for the role */
    label: string;
};

export const ROLE_CONFIG: Record<RoleKey, RoleConfig> = {
    [RoleKey.SUPER_ADMIN]: {
        dashboardTitle: 'Super Admin Dashboard',
        label: 'Super Admin',
    },
    [RoleKey.ADMIN]: {
        dashboardTitle: 'Admin Dashboard',
        label: 'Admin',
    },
    [RoleKey.EMPLOYEE]: {
        dashboardTitle: 'User Dashboard',
        label: 'User',
    },
};

/**
 * Get the role config for a given role key string.
 * Falls back to a generic config if the key is unknown.
 */
export const getRoleConfig = (key: string): RoleConfig =>
    ROLE_CONFIG[key as RoleKey] ?? { dashboardTitle: 'Dashboard', label: 'User' };
