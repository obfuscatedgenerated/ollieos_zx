import {Z80State, stack_pop} from "../chips/z80";
import {BANK_SIZE, SpectrumBus} from "./bus";
import {to_uint16, to_uint8} from "../types";

const HEADER_SIZE = 27;
const SIZE = HEADER_SIZE + (BANK_SIZE * 3);

export const load_sna = (file: Uint8Array, state: Z80State, bus: SpectrumBus) => {
    if (file.length !== SIZE) {
        throw new Error(`Snapshot must be exactly ${SIZE} bytes (got ${file.length})`);
    }

    // ram is after headers, 3x 16KB banks
    bus.load_bank(5, file.subarray(HEADER_SIZE, HEADER_SIZE + BANK_SIZE));
    bus.load_bank(2, file.subarray(HEADER_SIZE + BANK_SIZE, HEADER_SIZE + BANK_SIZE * 2));
    bus.load_bank(0, file.subarray(HEADER_SIZE + BANK_SIZE * 2, HEADER_SIZE + BANK_SIZE * 3));

    const byte_at = (offset: number) => to_uint8(file[offset]);

    // words read low byte first
    const word_at = (offset: number) => to_uint16(byte_at(offset) | (byte_at(offset + 1) << 8));

    // load registers and state in order
    state.i = byte_at(0);
    state.hl_ = word_at(1);
    state.de_ = word_at(3);
    state.bc_ = word_at(5);
    state.af_ = word_at(7);
    state.l = byte_at(9);
    state.h = byte_at(10);
    state.e = byte_at(11);
    state.d = byte_at(12);
    state.c = byte_at(13);
    state.b = byte_at(14);
    state.iy = word_at(15);
    state.ix = word_at(17);

    const iff = (byte_at(19) & 4) !== 0 ? 1 : 0
    state.iff1 = iff;
    state.iff2 = iff;

    state.r = byte_at(20);
    state.f = byte_at(21);
    state.a = byte_at(22);
    state.sp = word_at(23);
    state.im = byte_at(25);

    bus.border = byte_at(26) & 7

    state.halted = false;
    state.interrupt_delay = false;

    // read pc from stack
    state.pc = stack_pop(state, bus);
};
