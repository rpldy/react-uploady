const pick = <T>(obj: T, props: string[]): T =>
    obj && Object.keys(obj).reduce((res, key) => {
        if (~props.indexOf(key)) {
            res[key] = (obj as Record<string, unknown>)[key];
        }
        return res;
    }, {} as Record<string, unknown>) as T;

export default pick;
