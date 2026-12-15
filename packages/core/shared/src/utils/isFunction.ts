function isFunction(f: any): f is (...args: any[]) => any {
    return typeof (f) === "function";
}

export default isFunction;
