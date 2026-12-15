import merge, { isMergeObj } from "./merge";
import type { MergeFn } from "./merge";

/**
 * does deep clone to the passed object, returning a new object
 * @param obj
 * @param mergeFn the merge function to use (default: utils/merge)
 * @returns {Object}
 */
const clone = <T>(obj: T, mergeFn: MergeFn = merge): T =>
    isMergeObj(obj) ?
        mergeFn((Array.isArray(obj) ? [] : {}) as T, obj) :
        obj;

export default clone;
