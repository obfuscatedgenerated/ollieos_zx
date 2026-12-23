export class Tape {
    #blocks: Uint8Array[] = [];
    #position = 0;

    readonly #length: number;

    constructor(file: Uint8Array) {
        this.#length = file.length;

        let offset = 0;
        while (offset < file.length) {
            const length = file[offset] | (file[offset + 1] << 8);
            this.#blocks.push(file.subarray(offset + 2, offset + 2 + length));
            offset += length + 2;
        }
    }

    next_block(): Uint8Array | null {
        if (this.#position >= this.#blocks.length) {
            return null;
        }

        const block = this.#blocks[this.#position];
        this.#position++;
        return block;
    }

    has_more(): boolean {
        return this.#position < this.#blocks.length;
    }

    get length(): number {
        return this.#length;
    }

    get position(): number {
        return this.#position;
    }
}
