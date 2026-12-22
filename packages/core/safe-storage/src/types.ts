//follows the published type (DOM Storage), at runtime getItem/key return undefined when storage isn't supported
export type SafeStorage = Storage & {
    isSupported: boolean;
};
