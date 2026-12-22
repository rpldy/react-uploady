import { hasWindow, logger } from "@rpldy/shared";
import type { SafeStorage } from "./types";

const safeStorageCreator = (storageType: string): SafeStorage => {
    let isSupported = false;

    const checkSupport = () => {
        try {
            if (hasWindow() && storageType in window) {
                const key = "__lsTest";
                (window as any)[storageType].setItem(key, `__test-${Date.now()}`);
                (window as any)[storageType].removeItem(key);
                isSupported = true;
            }
        }
        catch(ex){ // eslint-disable-line
            //fail silently
        }
    };

    checkSupport();

    const methods = ["key", "getItem", "setItem", "removeItem", "clear"];

    const base = {
        isSupported,
        length: 0,
    };

    const safeStorage = methods.reduce<Record<string, unknown>>(
        (res, method) => {
            res[method] = (...args: unknown[]) =>
                isSupported ? (window as any)[storageType][method](...args) : undefined;

            return res;
        }, base);

    const setItem = safeStorage.setItem as (...args: unknown[]) => void;

    //writes can still fail when storage is supported (ex: QuotaExceededError)
    safeStorage.setItem = (...args: unknown[]) => {
        try {
            setItem(...args);
        } catch (ex) {
            logger.debugLog(`safeStorage: failed to write to ${storageType}`, ex);
        }
    };

    Object.defineProperty(safeStorage, "length", {
        get(){
            return isSupported ? (window as any)[storageType].length : 0;
        }
    });

    return safeStorage as SafeStorage;
};

export default safeStorageCreator;
