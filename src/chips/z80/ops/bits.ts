import {OpHandler, register} from "./registry";
import {fetch_opcode} from "../fetch";
import {get_high_index, get_low_index, get_operand, OPERAND_AT_HL, set_operand} from "../operands";
import {to_uint8, uint8} from "../../../types";
import {Z80State} from "../state";
import {compute_parity_flag, compute_result_flags, Flag, get_flag} from "../flags";

// CB prefix table
const handle_bit_prefix: OpHandler = (state, bus, opcode) => {
    const cb_opcode = fetch_opcode(state, bus);
    const group = cb_opcode >> 6;

    const index = get_low_index(cb_opcode);
    const value = get_operand(state, bus, index);

    // operation for group 0, bit number for the rest
    const op_or_bit = get_high_index(cb_opcode);

    switch (group) {
        case 0: // rotate/shift
            set_operand(state, bus, index, rotate_or_shift(state, op_or_bit, value));
            return index === OPERAND_AT_HL ? 15 : 8;
        case 1: // BIT
            test_bit(state, value, op_or_bit);
            return index === OPERAND_AT_HL ? 12 : 8;
        case 2: // RES
            set_operand(state, bus, index, to_uint8(value & ~(1 << op_or_bit)));
            return index === OPERAND_AT_HL ? 15 : 8;
        case 3: // SET
            set_operand(state, bus, index, to_uint8(value | (1 << op_or_bit)));
            return index === OPERAND_AT_HL ? 15 : 8;
        default:
            throw new Error(`Invalid CB group ${group}`);
    }
};

enum RotateShiftOp {
    // rotate left
    RLC = 0,
    // rotate right
    RRC = 1,
    // rotate left through carry
    RL = 2,
    // rotate right through carry
    RR = 3,
    // shift left, 0 in bottom
    SLA = 4,
    // shift right, retain sign
    SRA = 5,
    // shift left, 1 in bottom
    SLL = 6,
    // shift right, 0 in top
    SRL = 7
}

export const rotate_or_shift = (state: Z80State, operation: RotateShiftOp, value: uint8): uint8 => {
    const carry = get_flag(state, Flag.CARRY);

    let result_raw: number;
    switch (operation) {
        case RotateShiftOp.RLC: result_raw = (value << 1) | (value >> 7); break;
        case RotateShiftOp.RRC: result_raw = (value >> 1) | (value << 7); break;
        case RotateShiftOp.RL: result_raw = (value << 1) | carry; break;
        case RotateShiftOp.RR: result_raw = (value >> 1) | (carry << 7); break;
        case RotateShiftOp.SLA: result_raw = value << 1; break;
        case RotateShiftOp.SRA: result_raw = (value >> 1) | (value & 0x80); break;
        case RotateShiftOp.SLL: result_raw = (value << 1) | 1; break;
        case RotateShiftOp.SRL: result_raw = value >> 1; break;
        default:
            throw new Error(`Invalid rotate/shift operation ${operation}`);
    }

    const result = to_uint8(result_raw);

    let flags = compute_result_flags(result);
    flags |= compute_parity_flag(result);

    const is_left_op = operation % 2 === 0;
    const fell_off = value & (is_left_op ? 0x80 : 0x01);

    if (fell_off !== 0) {
        flags |= Flag.CARRY;
    }

    state.f = to_uint8(flags);

    return result;
};

export const test_bit = (state: Z80State, value: uint8, bit: number): void => {
    const tested = to_uint8(value & (1 << bit));

    let flags = compute_result_flags(tested);
    flags |= compute_parity_flag(tested);
    flags |= Flag.HALF_CARRY;
    flags |= get_flag(state, Flag.CARRY);

    state.f = to_uint8(flags);
};

export const register_bit = () => {
    register(0xCB, handle_bit_prefix);
};
