class XhrPromise extends Promise<XMLHttpRequest> {
    xhr: XMLHttpRequest;

    constructor(fn: (resolve: (xhr: XMLHttpRequest) => void, reject: (reason: XMLHttpRequest) => void) => void, req: XMLHttpRequest) {
        super(fn);
        this.xhr = req;
    }
}

export default XhrPromise;
