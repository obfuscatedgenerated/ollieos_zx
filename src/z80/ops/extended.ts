import {create_op_table, OpHandler, register_subtable} from "./registry";
import {fetch_word} from "../fetch";
import {get_pair, get_pair_index, set_pair} from "../operands";
import {read_word, write_word} from "../words";
import {alu_subtract} from "../alu";
import {InterruptMode, uint8} from "../../types";
import {stack_pop} from "../stack";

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

    table.register(0x77, unused);
    table.register(0x7F, unused);

    register_subtable(0xED, table);
};
