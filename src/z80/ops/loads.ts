import {OpHandler, register_range} from "./registry";
import {
    get_high_index,
    get_low_index,
    get_operand,
    get_pair_index,
    OPERAND_AT_HL,
    set_operand,
    set_pair
} from "../operands";
import {fetch_byte, fetch_word} from "../fetch";

// LD r,r'
const load_register: OpHandler = (state, bus, opcode) => {
    const destination = get_high_index(opcode);
    const source = get_low_index(opcode);

    set_operand(state, bus, destination, get_operand(state, bus, source));

    const uses_memory = destination === OPERAND_AT_HL || source === OPERAND_AT_HL;
    return uses_memory ? 7 : 4;
};

// LD r,n
const load_register_immediate: OpHandler = (state, bus, opcode) => {
    const destination = get_high_index(opcode);
    const value = fetch_byte(state, bus);

    set_operand(state, bus, destination, value);

    return destination === OPERAND_AT_HL ? 10 : 7;
};

// LD rr,nn
const load_pair_immediate: OpHandler = (state, bus, opcode) => {
    const pair_index = get_pair_index(opcode);
    const value = fetch_word(state, bus);

    set_pair(state, pair_index, value);

    return 10;
};

export const register_loads = (): void => {
    // the gap at 0x76 is HALT, which takes the slot that would be LD (HL),(HL)
    register_range(0x40, 0x75, load_register); // LD r,r'
    register_range(0x77, 0x7F, load_register); // LD r,r'

    register_range(0x06, 0x3E, load_register_immediate, 8); // LD r,n
    register_range(0x01, 0x31, load_pair_immediate, 16); // LD rr,nn
};
