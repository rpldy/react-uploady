import { isFunction } from "@rpldy/shared";

import type { BatchItem, SendOptions } from "@rpldy/shared";

//FormData in react-native may lack set() and delete()
type FormDataLike = FormData | Pick<FormData, "append" | "delete"> | Pick<FormData, "append">;

/**
 * mimics FormData.set() when its not available (react-native)
 * in case FormData.delete() isnt available, will append only (unlike set)
 */
const addToFormData = (fd: FormDataLike, name: string, ...rest: [value: unknown, fileName?: string]) => {
    //rest = [value, fileName = undefined]
    //cast: FormData's overloads can't take the union, and non-string values (numbers, booleans) are stringified at runtime
    if ("set" in fd) {
        fd.set(name, ...(rest as [Blob, string?]));
    } else {
        if ("delete" in fd) {
            fd.delete(name);
        }
        fd.append(name, ...(rest as [Blob, string?]));
    }
};

const getFormFileField = (fd: FormData, items: BatchItem[], options: SendOptions) => {
    const single = (items.length === 1);

    items.forEach((item: BatchItem, i: number) => {
        const name = single ? options.paramName :
            (isFunction(options.formatGroupParamName) ?
                options.formatGroupParamName(i, options.paramName) :
                `${options.paramName}[${i}]`);

        if (item.file) {
            addToFormData(fd, name, item.file, item.file.name);
        } else if (item.url) {
            addToFormData(fd, name, item.url);
        }
    });
};

const prepareFormData = (items: BatchItem[], options: SendOptions): FormData => {
    const fd = new FormData();

    if (options.params) {
        Object.entries(options.params)
            .forEach(([key, val]) => {
                if (options.formDataAllowUndefined || val !== undefined) {
                    addToFormData(fd, key, val);
                }
            });
    }

    getFormFileField(fd, items, options);

    return fd;
};

export default prepareFormData;
