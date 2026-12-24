import {Z80State} from "../state";
import {Bus} from "../bus";
import {OpHandler, OpTable} from "./registry";
import {to_uint16, to_uint8, uint8} from "../../../types";
import {get_pair, Pair, set_pair} from "../operands";
import {compute_parity_flag, compute_result_flags, Flag, get_flag, has_flag} from "../flags";

export type BlockStep = (state: Z80State, bus: Bus, direction: 1 | -1) => boolean;

const BLOCK_BACKWARDS = 0x08;
const BLOCK_REPEAT = 0x10;

// the real chip changes half-carry and parity when a port op is about to repeat (undocumented)
const adjust_repeating_port_flags = (state: Z80State): void => {
    let flags = get_flag(state, Flag.SIGN | Flag.ZERO | Flag.SUBTRACT | Flag.CARRY | Flag.PARITY);
    let parity_source = state.b as number;

    if (has_flag(state, Flag.CARRY)) {
        const counting_down = has_flag(state, Flag.SUBTRACT);
        parity_source += counting_down ? -1 : 1;

        // the low digit of b would carry or borrow
        if ((state.b & 0xF) === (counting_down ? 0x0 : 0xF)) {
            flags |= Flag.HALF_CARRY;
        }
    }

    // flips parity if the bottom 3 bits have an odd number of 1s
    if (compute_parity_flag(to_uint8(parity_source & 7)) === 0) {
        flags ^= Flag.PARITY;
    }

    state.f = to_uint8(flags);
};

// makes a handler for all 4 versions of a block op, on_repeat runs if it's about to go again
const make_block_handler = (run_step: BlockStep, on_repeat?: (state: Z80State) => void): OpHandler =>
    (state, bus, opcode) => {
        const direction = (opcode & BLOCK_BACKWARDS) !== 0 ? -1 : 1;
        const should_repeat = run_step(state, bus, direction);

        if ((opcode & BLOCK_REPEAT) !== 0 && should_repeat) {
            // move back to the start of this instruction, so the next step runs it again
            state.pc = to_uint16(state.pc - 2);
            on_repeat?.(state);
            return 21;
        }

        return 16;
    };

// copies a byte from the memory at hl to the memory at de, and counts down bc
const copy_step: BlockStep = (state, bus, direction) => {
    const hl = get_pair(state, Pair.HL);
    const de = get_pair(state, Pair.DE);
    const new_bc = to_uint16(get_pair(state, Pair.BC) - 1);

    bus.write_memory(de, bus.read_memory(hl));

    set_pair(state, Pair.HL, to_uint16(hl + direction));
    set_pair(state, Pair.DE, to_uint16(de + direction));
    set_pair(state, Pair.BC, new_bc);

    let flags = get_flag(state, Flag.SIGN | Flag.ZERO | Flag.CARRY);
    if (new_bc !== 0) {
        flags |= Flag.PARITY;
    }

    state.f = to_uint8(flags);

    return new_bc !== 0;
};

// compares a with the memory at hl, and counts down bc
const search_step: BlockStep = (state, bus, direction) => {
    const hl = get_pair(state, Pair.HL);
    const value = bus.read_memory(hl);

    const result = to_uint8(state.a - value);
    const new_bc = to_uint16(get_pair(state, Pair.BC) - 1);

    set_pair(state, Pair.HL, to_uint16(hl + direction));
    set_pair(state, Pair.BC, new_bc);

    let flags = compute_result_flags(result);
    flags |= Flag.SUBTRACT;
    flags |= get_flag(state, Flag.CARRY);

    if (new_bc !== 0) {
        flags |= Flag.PARITY;
    }

    if ((state.a & 0xF) < (value & 0xF)) {
        flags |= Flag.HALF_CARRY;
    }

    state.f = to_uint8(flags);

    return (new_bc !== 0) && (result !== 0);
};

const set_port_flags = (state: Z80State, value: uint8, total: number): void => {
    let flags = compute_result_flags(state.b);
    flags |= compute_parity_flag(to_uint8((total & 7) ^ state.b));

    if (total > 0xFF) {
        flags |= Flag.HALF_CARRY | Flag.CARRY;
    }

    if ((value & 0x80) !== 0) {
        flags |= Flag.SUBTRACT;
    }

    state.f = to_uint8(flags);
};

// reads the port in bc into the memory at hl, and counts down b
const read_port_step: BlockStep = (state, bus, direction) => {
    const bc = get_pair(state, Pair.BC);
    const value = bus.read_port(bc);

    const hl = get_pair(state, Pair.HL);
    bus.write_memory(hl, value);

    set_pair(state, Pair.HL, to_uint16(hl + direction));
    state.b = to_uint8(state.b - 1);

    const total = value + ((state.c + direction) & 0xFF);
    set_port_flags(state, value, total);

    return state.b !== 0;
};

// counts down b, then writes the memory at hl to the port in bc
const write_port_step: BlockStep = (state, bus, direction) => {
    const hl = get_pair(state, Pair.HL);
    const value = bus.read_memory(hl);

    state.b = to_uint8(state.b - 1);

    const bc = get_pair(state, Pair.BC);
    bus.write_port(bc, value);

    set_pair(state, Pair.HL, to_uint16(hl + direction));

    const total = value + state.l;
    set_port_flags(state, value, total);

    return state.b !== 0;
};

export const register_ext_blocks = (table: OpTable) => {
    const copy = make_block_handler(copy_step);
    const search = make_block_handler(search_step);

    const read_port = make_block_handler(read_port_step, adjust_repeating_port_flags);
    const write_port = make_block_handler(write_port_step, adjust_repeating_port_flags);

    table.register(0xA0, copy); // LDI
    table.register(0xA8, copy); // LDD
    table.register(0xB0, copy); // LDIR
    table.register(0xB8, copy); // LDDR

    table.register(0xA1, search); // CPI
    table.register(0xA9, search); // CPD
    table.register(0xB1, search); // CPIR
    table.register(0xB9, search); // CPDR

    table.register(0xA2, read_port); // INI
    table.register(0xAA, read_port); // IND
    table.register(0xB2, read_port); // INIR
    table.register(0xBA, read_port); // INDR

    table.register(0xA3, write_port); // OUTI
    table.register(0xAB, write_port); // OUTD
    table.register(0xB3, write_port); // OTIR
    table.register(0xBB, write_port); // OTDR
};
