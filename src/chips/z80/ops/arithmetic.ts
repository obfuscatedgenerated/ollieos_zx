import {OpHandler, register_range} from "./registry";
import {to_uint16, uint8} from "../../../types";
import {Z80State} from "../state";
import {Flag, has_flag} from "../flags";
import {
    alu_add,
    alu_add_pair,
    alu_and,
    alu_compare,
    alu_decrement,
    alu_increment,
    alu_or,
    alu_subtract,
    alu_xor
} from "../alu";
import {fetch_byte} from "../fetch";
import {
    get_high_index,
    get_low_index,
    get_operand,
    get_pair,
    get_pair_index,
    OPERAND_AT_HL,
    Pair,
    set_operand,
    set_pair
} from "../operands";

// the 8 operations between A and a value, encoded as a 3-bit index in the opcode
export enum ALUOperation {
    ADD = 0,
    // add with carry
    ADC = 1,
    SUB = 2,
    // subtract with carry
    SBC = 3,
    AND = 4,
    XOR = 5,
    OR = 6,
    // compare
    CP = 7
}

export const run_alu_operation = (state: Z80State, operation: ALUOperation, value: uint8): void => {
    const carry = has_flag(state, Flag.CARRY) ? 1 : 0;

    switch (operation) {
        case ALUOperation.ADD: alu_add(state, value, 0); break;
        case ALUOperation.ADC: alu_add(state, value, carry); break;
        case ALUOperation.SUB: alu_subtract(state, value, 0); break;
        case ALUOperation.SBC: alu_subtract(state, value, carry); break;
        case ALUOperation.AND: alu_and(state, value); break;
        case ALUOperation.XOR: alu_xor(state, value); break;
        case ALUOperation.OR: alu_or(state, value); break;
        case ALUOperation.CP: alu_compare(state, value); break;
        default: throw new Error(`ALU operation ${operation} is not implemented`);
    }
};

// runs an ALU operation on A and a register (or the memory at HL)
const handle_alu_operand: OpHandler = (state, bus, opcode) => {
    const operation = get_high_index(opcode) as ALUOperation;
    const source = get_low_index(opcode);

    run_alu_operation(state, operation, get_operand(state, bus, source));

    return source === OPERAND_AT_HL ? 7 : 4;
};

// runs an ALU operation on A and the next byte
const handle_alu_immediate: OpHandler = (state, bus, opcode) => {
    const operation = get_high_index(opcode) as ALUOperation;

    run_alu_operation(state, operation, fetch_byte(state, bus));

    return 7;
};

// increments a register (or the memory at HL) by 1
const handle_inc_operand: OpHandler = (state, bus, opcode) => {
    const index = get_high_index(opcode);
    const value = get_operand(state, bus, index);
    set_operand(state, bus, index, alu_increment(state, value));

    // memory is read then written, with 1 extra internal cycle
    return index === OPERAND_AT_HL ? 11 : 4;
};

// decrements a register (or the memory at HL) by 1
const handle_dec_operand: OpHandler = (state, bus, opcode) => {
    const index = get_high_index(opcode);
    const value = get_operand(state, bus, index);
    set_operand(state, bus, index, alu_decrement(state, value));

    // memory is read then written, with 1 extra internal cycle
    return index === OPERAND_AT_HL ? 11 : 4;
};

// increments a pair by 1 (flags don't change)
const handle_inc_pair: OpHandler = (state, bus, opcode) => {
    const pair_index = get_pair_index(opcode);
    const pair_value = get_pair(state, pair_index);
    set_pair(state, pair_index, to_uint16(pair_value + 1));

    return 6;
};

// decrements a pair by 1 (flags don't change)
const handle_dec_pair: OpHandler = (state, bus, opcode) => {
    const pair_index = get_pair_index(opcode);
    const pair_value = get_pair(state, pair_index);
    set_pair(state, pair_index, to_uint16(pair_value - 1));

    return 6;
};

// adds a pair to HL
const handle_add_pair_to_hl: OpHandler = (state, bus, opcode) => {
    const hl = get_pair(state, Pair.HL);
    const value = get_pair(state, get_pair_index(opcode));
    set_pair(state, Pair.HL, alu_add_pair(state, hl, value));

    return 11;
};

export const register_arithmetic = () => {
    register_range(0x80, 0xBF, handle_alu_operand); // ADD/ADC/SUB/SBC/AND/XOR/OR/CP A,r
    register_range(0xC6, 0xFE, handle_alu_immediate, 8); // ADD/ADC/SUB/SBC/AND/XOR/OR/CP A,n

    register_range(0x04, 0x3C, handle_inc_operand, 8); // INC r
    register_range(0x05, 0x3D, handle_dec_operand, 8); // DEC r

    register_range(0x03, 0x33, handle_inc_pair, 16); // INC rr
    register_range(0x0B, 0x3B, handle_dec_pair, 16); // DEC rr
    register_range(0x09, 0x39, handle_add_pair_to_hl, 16); // ADD HL,rr
};
