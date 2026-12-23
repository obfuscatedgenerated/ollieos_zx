import {OpHandler, register, register_range} from "./registry";
import {
    get_af,
    get_high_index,
    get_low_index,
    get_operand, get_pair,
    get_pair_index,
    OPERAND_AT_HL, Pair,
    set_operand,
    set_pair
} from "../operands";
import {fetch_byte, fetch_word} from "../fetch";
import {stack_pop, stack_push} from "../stack";
import {to_uint16, to_uint8} from "../../types";

// copies one register to another (either can be the memory at HL)
const load_register: OpHandler = (state, bus, opcode) => {
    const destination = get_high_index(opcode);
    const source = get_low_index(opcode);

    set_operand(state, bus, destination, get_operand(state, bus, source));

    const uses_memory = destination === OPERAND_AT_HL || source === OPERAND_AT_HL;
    return uses_memory ? 7 : 4;
};

// loads the next byte into a register (or the memory at HL)
const load_register_immediate: OpHandler = (state, bus, opcode) => {
    const destination = get_high_index(opcode);
    const value = fetch_byte(state, bus);

    set_operand(state, bus, destination, value);

    return destination === OPERAND_AT_HL ? 10 : 7;
};

// loads the next two bytes into a pair
const load_pair_immediate: OpHandler = (state, bus, opcode) => {
    const pair_index = get_pair_index(opcode);
    const value = fetch_word(state, bus);

    set_pair(state, pair_index, value);

    return 10;
};

// the pair index that means AF instead of SP, only for PUSH and POP
const PAIR_AF = 3;

// pushes a pair onto the stack
const push_pair: OpHandler = (state, bus, opcode) => {
    const pair_index = get_pair_index(opcode);
    const value = pair_index === PAIR_AF ? get_af(state) : get_pair(state, pair_index);

    stack_push(state, bus, value);

    return 11;
};

// pops a pair off the stack
const pop_pair: OpHandler = (state, bus, opcode) => {
    const pair_index = get_pair_index(opcode);
    const value = stack_pop(state, bus);

    if (pair_index === PAIR_AF) {
        state.a = to_uint8(value >> 8);
        state.f = to_uint8(value);
    } else {
        set_pair(state, pair_index, value);
    }

    return 10;
}

// moves the stack pointer to the address in hl
const move_sp_to_hl: OpHandler = (state, bus, opcode) => {
    state.sp = get_pair(state, Pair.HL);
    return 6;
}

// writes a to memory at bc or de
const store_a_at_pair: OpHandler = (state, bus, opcode) => {
    const pair_index = get_pair_index(opcode);
    const address = get_pair(state, pair_index);

    bus.write_memory(address, state.a);

    return 7;
}

// loads a from memory at bc or de
const load_a_from_pair: OpHandler = (state, bus, opcode) => {
    const pair_index = get_pair_index(opcode);
    const address = get_pair(state, pair_index);

    state.a = bus.read_memory(address);

    return 7;
}

// writes hl to a fixed address low byte first, then high byte
const store_hl_at_fixed_address: OpHandler = (state, bus, opcode) => {
    const address = fetch_word(state, bus);
    const hl = get_pair(state, Pair.HL);

    bus.write_memory(address, to_uint8(hl));
    bus.write_memory(to_uint16(address + 1), to_uint8(hl >> 8));

    return 16;
}

// loads hl from a fixed address low byte first, then high byte
const load_hl_from_fixed_address: OpHandler = (state, bus, opcode) => {
    const address = fetch_word(state, bus);
    const low = bus.read_memory(address);
    const high = bus.read_memory(to_uint16(address + 1));

    set_pair(state, Pair.HL, to_uint16((high << 8) | low));

    return 16;
}

// writes a to a fixed address
const store_a_at_fixed_address: OpHandler = (state, bus, opcode) => {
    const address = fetch_word(state, bus);
    bus.write_memory(address, state.a);

    return 13;
}

// loads a from a fixed address
const load_a_from_fixed_address: OpHandler = (state, bus, opcode) => {
    const address = fetch_word(state, bus);
    state.a = bus.read_memory(address);

    return 13;
}

// swaps af with its shadow af'
const swap_af: OpHandler = (state, bus, opcode) => {
    const temp = get_af(state);
    state.a = to_uint8(state.af_ >> 8);
    state.f = to_uint8(state.af_);
    state.af_ = temp;

    return 4;
}

// swaps all of bc, de, hl with their shadows bc', de', hl'
const swap_pairs: OpHandler = (state, bus, opcode) => {
    const bc = get_pair(state, Pair.BC);
    const de = get_pair(state, Pair.DE);
    const hl = get_pair(state, Pair.HL);

    set_pair(state, Pair.BC, state.bc_);
    set_pair(state, Pair.DE, state.de_);
    set_pair(state, Pair.HL, state.hl_);

    state.bc_ = bc;
    state.de_ = de;
    state.hl_ = hl;

    return 4;
}

// swaps de and hl with each other
const swap_de_hl: OpHandler = (state, bus, opcode) => {
    const de = get_pair(state, Pair.DE);
    const hl = get_pair(state, Pair.HL);

    set_pair(state, Pair.DE, hl);
    set_pair(state, Pair.HL, de);

    return 4;
}

// swaps hl with the top of the stack
const swap_stack_hl: OpHandler = (state, bus, opcode) => {
    const stack_val = stack_pop(state, bus);
    const hl = get_pair(state, Pair.HL);

    stack_push(state, bus, hl);
    set_pair(state, Pair.HL, stack_val);

    return 19;
}

export const register_loads = (): void => {
    // the gap at 0x76 is HALT, which takes the slot that would be LD (HL),(HL)
    register_range(0x40, 0x75, load_register); // LD r,r'
    register_range(0x77, 0x7F, load_register); // LD r,r'

    register_range(0x06, 0x3E, load_register_immediate, 8); // LD r,n
    register_range(0x01, 0x31, load_pair_immediate, 16); // LD rr,nn

    register_range(0xC5, 0xF5, push_pair, 16); // PUSH rr
    register_range(0xC1, 0xF1, pop_pair, 16); // POP rr

    register(0xF9, move_sp_to_hl); // LD SP,HL

    register_range(0x02, 0x12, store_a_at_pair, 16); // LD (rr),A
    register_range(0x0A, 0x1A, load_a_from_pair, 16); // LD A,(rr)

    register(0x22, store_hl_at_fixed_address); // LD (nn),HL
    register(0x2A, load_hl_from_fixed_address); // LD HL,(nn)

    register(0x32, store_a_at_fixed_address); // LD (nn),A
    register(0x3A, load_a_from_fixed_address); // LD A,(nn)

    register(0x08, swap_af); // EX AF,AF'
    register(0xD9, swap_pairs); // EXX
    register(0xEB, swap_de_hl); // EX DE,HL
    register(0xE3, swap_stack_hl); // EX (SP),HL
};
