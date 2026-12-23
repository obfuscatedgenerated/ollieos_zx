import {Bus, Flag, get_pair, has_flag, set_flag, Pair, set_pair, Z80State, clear_flag, stack_pop} from "../z80";
import {Tape} from "./tape";
import {to_uint16, to_uint8} from "../types";

export const LOAD_ROUTINE = 0x556;

export const load_next_block = (state: Z80State, bus: Bus, tape: Tape) => {
    const block = tape.next_block();
    if (!block) {
        throw new Error("No more blocks to load");
    }

    // 0x00 for a header, 0xFF for data
    const flag = block[0];
    // the last byte is a checksum for catching bad reads from a real tape, so a file doesn't need it
    const contents = block.subarray(1, block.length - 1);
    const wanted = get_pair(state, Pair.DE);

    if (flag === state.a) {
        const count = Math.min(contents.length, wanted);

        // carry on means load, off means only verify against memory
        if (has_flag(state, Flag.CARRY)) {
            for (let index = 0; index < count; index++) {
                bus.write_memory(to_uint16(state.ix + index), to_uint8(contents[index]));
            }
        }

        // the real routine moves these as it goes, so leave them where it would have
        state.ix = to_uint16(state.ix + count);

        const new_de = to_uint16(wanted - count);
        set_pair(state, Pair.DE, new_de);

        // the caller checks carry to see if it worked, which means getting every byte it asked for
        if (new_de === 0) {
            set_flag(state, Flag.CARRY);
        } else {
            clear_flag(state, Flag.CARRY);
        }
    } else {
        // not the kind of block it wanted, which is normal, the rom just asks again for the next one
        clear_flag(state, Flag.CARRY);
    }

    // the routine was called, so return to the caller like RET would
    state.pc = stack_pop(state, bus);
};
