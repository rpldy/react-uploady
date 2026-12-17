const isPlainObject = (obj: unknown): boolean => {
    const proto: any = Object.getPrototypeOf(Object(obj));

    return !!obj &&
        typeof obj === "object" &&
        (proto?.constructor.name === "Object" || !proto) &&
        !Object.prototype.hasOwnProperty.call(obj, "__proto__");
};

export default isPlainObject;
