import { createRawUploader, RawUploaderEnhancer } from "../lib/types";

const testCreateRawUploader = (): void => {
    const enhancer: RawUploaderEnhancer = (uploader) => uploader;

    const uploader = createRawUploader({ enhancer, concurrent: true, maxConcurrent: 3 });

    uploader.add({ name: "test.png", size: 123, type: "image", lastModified: 1234 } as File);
    console.log(uploader.update({ concurrent: false }).getOptions().maxConcurrent);
};

export {
    testCreateRawUploader,
};
