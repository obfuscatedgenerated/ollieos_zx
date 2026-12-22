import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, select_files } from "./opcodes";

// pinned so the tests can't change underneath the project
const COMMIT = "ebe1875d48f374bcfd4b505d8eb8ee751568b5f7";
const BASE_URL = `https://raw.githubusercontent.com/SingleStepTests/z80/${COMMIT}/v1`;
const PARALLEL_DOWNLOADS = 8;

const download = async (file: string): Promise<void> => {
    const response = await fetch(`${BASE_URL}/${encodeURIComponent(file)}`);
    if (!response.ok) {
        throw new Error(`Couldn't download ${file}: HTTP ${response.status}`);
    }

    // renamed once complete, so an interrupted download is never mistaken for a finished one
    const destination = path.join(DATA_DIR, file);
    const partial = `${destination}.partial`;
    fs.writeFileSync(partial, Buffer.from(await response.arrayBuffer()));
    fs.renameSync(partial, destination);
};

const main = async (): Promise<void> => {
    const selectors = process.argv.slice(2);
    if (selectors.length === 0) {
        throw new Error("Choose which opcodes to download, e.g. npm run test:fetch -- 80-bf (or all, which is about 1 GB)");
    }

    const selected = select_files(selectors);
    const queue = selected.filter((file) => !fs.existsSync(path.join(DATA_DIR, file)));
    const total = queue.length;

    console.log(`${selected.length - total} already downloaded, ${total} to go`);
    fs.mkdirSync(DATA_DIR, {recursive: true});

    const work_through_queue = async (): Promise<void> => {
        for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
            await download(file);
            console.log(`Downloaded ${file}`);
        }
    };

    await Promise.all(Array.from({length: PARALLEL_DOWNLOADS}, work_through_queue));
};

main().catch((error: Error) => {
    console.error(error.message);
    process.exit(1);
});
