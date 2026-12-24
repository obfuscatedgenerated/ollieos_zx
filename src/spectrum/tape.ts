export class Tape {
    readonly #blocks: Uint8Array[] = [];
    #position = 0;

    constructor(blocks: Uint8Array[]) {
        this.#blocks = blocks;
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
        return this.#blocks.length;
    }

    get position(): number {
        return this.#position;
    }
}
