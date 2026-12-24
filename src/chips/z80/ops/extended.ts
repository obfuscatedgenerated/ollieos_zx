import {create_op_table, OpHandler, register_subtable} from "./registry";
import {fetch_word} from "../fetch";
import {
    get_high_index,
    get_operand,
    get_pair,
    get_pair_index,
    OPERAND_AT_HL,
    Pair,
    set_operand,
    set_pair
} from "../operands";
import {read_word, write_word} from "../words";
import {alu_add_pair_with_carry, alu_subtract, alu_subtract_pair_with_carry} from "../alu";
import {InterruptMode, to_uint16, to_uint8, uint8} from "../../../types";
import {stack_pop} from "../stack";
import {compute_parity_flag, compute_result_flags, Flag, get_flag} from "../flags";
import {register_ext_blocks} from "./ext_blocks";

const table = create_op_table("ED");

// writes a pair to a fixed address
const store_pair_at_address: OpHandler = (state, bus, opcode) => {
    const address = fetch_word(state, bus);

    const index = get_pair_index(opcode);
    const pair = get_pair(state, index);

    write_word(bus, address, pair);

    return 20;
};

// reads a pair from a fixed address
const load_pair_from_address: OpHandler = (state, bus, opcode) => {
    const address = fetch_word(state, bus);

    const index = get_pair_index(opcode);
    const pair = read_word(bus, address);

    set_pair(state, index, pair);

    return 20;
};

// makes a negative
const negate_a: OpHandler = (state, bus, opcode) => {
    const old_a = state.a;

    state.a = 0 as uint8;
    alu_subtract(state, old_a, 0);

    return 8;
};

// returns and restores whether interrupts were on
const return_from_interrupt: OpHandler = (state, bus, opcode) => {
    state.pc = stack_pop(state, bus);
    state.iff1 = state.iff2;

    return 14;
};

const make_set_interrupt_mode_handler: (mode: InterruptMode) => OpHandler =
    (mode) => (state, bus, opcode) => {
        state.im = mode;
        return 8;
    };

// copies a to i
const load_i_from_a: OpHandler = (state, bus, opcode) => {
    state.i = state.a;
    return 9;
};

// copies a to r
const load_r_from_a: OpHandler = (state, bus, opcode) => {
    state.r = state.a;
    return 9;
};

// copies i to a, setting flags
const load_a_from_i: OpHandler = (state, bus, opcode) => {
    state.a = state.i;

    let flags = compute_result_flags(state.a);
    flags |= get_flag(state, Flag.CARRY);

    if (state.iff2 === 1) {
        flags |= Flag.PARITY;
    }

    state.f = to_uint8(flags);

    return 9;
};

// copies r to a, setting flags
const load_a_from_r: OpHandler = (state, bus, opcode) => {
    state.a = state.r;

    let flags = compute_result_flags(state.a);
    flags |= get_flag(state, Flag.CARRY);

    if (state.iff2 === 1) {
        flags |= Flag.PARITY;
    }

    state.f = to_uint8(flags);

    return 9;
};

// reads the port addressed in BC into a register (for index 6, set flags only)
const input_operand: OpHandler = (state, bus, opcode) => {
    const operand_index = get_high_index(opcode);

    const bc = get_pair(state, Pair.BC);
    const value = bus.read_port(bc);

    if (operand_index !== OPERAND_AT_HL) {
        set_operand(state, bus, operand_index, value);
    }

    let flags = compute_result_flags(value);
    flags |= compute_parity_flag(value);
    flags |= get_flag(state, Flag.CARRY);

    state.f = to_uint8(flags);

    return 12;
};

// writes to the port addressed in BC from a register (for index 6, set flags only)
const output_operand: OpHandler = (state, bus, opcode) => {
    const operand_index = get_high_index(opcode);
    const value = operand_index === OPERAND_AT_HL ? to_uint8(0) : get_operand(state, bus, operand_index);

    const bc = get_pair(state, Pair.BC);
    bus.write_port(bc, value);

    return 12;
};

// adds a pair and carry to HL
const add_pair_to_hl_carry: OpHandler = (state, bus, opcode) => {
    const pair = get_pair(state, get_pair_index(opcode));
    const hl = get_pair(state, Pair.HL);
    const carry = get_flag(state, Flag.CARRY);

    set_pair(state, Pair.HL, alu_add_pair_with_carry(state, hl, pair, carry));

    return 15;
};

// subtracts a pair and carry from HL
const subtract_pair_from_hl_carry: OpHandler = (state, bus, opcode) => {
    const pair = get_pair(state, get_pair_index(opcode));
    const hl = get_pair(state, Pair.HL);
    const carry = get_flag(state, Flag.CARRY);

    set_pair(state, Pair.HL, alu_subtract_pair_with_carry(state, hl, pair, carry));

    return 15;
};

// rotate 3 hex digits right (low digit of a, both digits of the memory addressed by hl)
const rotate_right: OpHandler = (state, bus, opcode) => {
    const hl = get_pair(state, Pair.HL);
    const value = bus.read_memory(hl);

    const a_result = to_uint8((state.a & 0xF0) | (value & 0xF));
    const hl_result = to_uint8(((state.a & 0xF) << 4) | (value >> 4));

    let flags = compute_result_flags(a_result);
    flags |= compute_parity_flag(a_result);
    flags |= get_flag(state, Flag.CARRY);

    state.f = to_uint8(flags);

    state.a = a_result;
    bus.write_memory(hl, hl_result);

    return 18;
};

// rotate 3 hex digits left (low digit of a, both digits of the memory addressed by hl)
const rotate_left: OpHandler = (state, bus, opcode) => {
    const hl = get_pair(state, Pair.HL);
    const value = bus.read_memory(hl);

    const a_result = to_uint8((state.a & 0xF0) | (value >> 4));
    const hl_result = to_uint8(((value & 0xF) << 4) | (state.a & 0xF));

    let flags = compute_result_flags(a_result);
    flags |= compute_parity_flag(a_result);
    flags |= get_flag(state, Flag.CARRY);

    state.f = to_uint8(flags);

    state.a = a_result;
    bus.write_memory(hl, hl_result);

    return 18;
};

const unused: OpHandler = () => 8;

export const register_extended = () => {
    table.register_range(0x43, 0x73, store_pair_at_address, 16); // LD (nn),rr
    table.register_range(0x4B, 0x7B, load_pair_from_address, 16); // LD rr,(nn)

    table.register_range(0x44, 0x7C, negate_a, 8); // NEG

    table.register_range(0x45, 0x7D, return_from_interrupt, 8); // RETN/RETI

    const im_0 = make_set_interrupt_mode_handler(0);
    const im_1 = make_set_interrupt_mode_handler(1);
    const im_2 = make_set_interrupt_mode_handler(2);

    // IM 0
    table.register(0x46, im_0);
    table.register(0x4E, im_0);
    table.register(0x66, im_0);
    table.register(0x6E, im_0);

    // IM 1
    table.register(0x56, im_1);
    table.register(0x76, im_1);

    // IM 2
    table.register(0x5E, im_2);
    table.register(0x7E, im_2);

    table.register(0x47, load_i_from_a); // LD I,A
    table.register(0x4F, load_r_from_a); // LD R,A

    table.register(0x57, load_a_from_i); // LD A,I
    table.register(0x5F, load_a_from_r); // LD A,R

    table.register_range(0x40, 0x78, input_operand, 8); // IN r,(c)
    table.register_range(0x41, 0x79, output_operand, 8); // OUT (c),r

    table.register_range(0x4A, 0x7A, add_pair_to_hl_carry, 16); // ADC HL,rr
    table.register_range(0x42, 0x72, subtract_pair_from_hl_carry, 16); // SBC HL,rr

    table.register(0x67, rotate_right); // RRD
    table.register(0x6F, rotate_left); // RLD

    table.register(0x77, unused);
    table.register(0x7F, unused);

    register_ext_blocks(table);

    register_subtable(0xED, table);
};
