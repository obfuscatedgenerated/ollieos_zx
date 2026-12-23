import {to_uint8, uint16, uint8} from "../types";

const ROWS = 8;

export class SpectrumKeyboard {
    #rows = new Uint8Array(ROWS).fill(0x1F);

    press(row: number, bit: number) {
        this.#rows[row] &= ~(1 << bit);
    }

    release(row: number, bit: number) {
        this.#rows[row] |= 1 << bit;
    }

    release_all() {
        this.#rows.fill(0x1F);
    }

    read(address: uint16): uint8 {
        let result = 0x1F;

        for (let row = 0; row < ROWS; row++) {
            if ((address & (0x100 << row)) === 0) {
                result &= this.#rows[row];
            }
        }

        return to_uint8(result);
    }
}
