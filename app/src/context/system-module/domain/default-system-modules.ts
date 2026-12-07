/**
 * DefaultSystemModule describes a module that must exist in every installation.
 */
export interface DefaultSystemModule {
    name: string;
    icon: string;
    enabled: boolean;
}

/**
 * DEFAULT_SYSTEM_MODULES lists the modules created on startup when they do not exist yet.
 * Existing modules are never overwritten, so toggling one off in the database is preserved.
 */
export const DEFAULT_SYSTEM_MODULES: readonly DefaultSystemModule[] = [{ name: 'HOME', icon: 'home', enabled: true }];
