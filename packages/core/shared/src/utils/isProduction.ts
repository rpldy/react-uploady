//only NODE_ENV is read, so no need for the full node typings
declare const process: { env: { NODE_ENV?: string } };

function isProduction(): boolean {
    return process.env.NODE_ENV === "production";
}

export default isProduction;
