export interface SimpleState<T> {
    state: T;
    update: (updater: (state: T) => void) => T;
    unwrap: (proxy?: Record<string, any>) => T | Record<string, any>;
}
