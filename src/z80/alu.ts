import {BoolNum, to_uint8, uint8} from "../types";
import {Z80State} from "./state";
import {compute_parity_flag, compute_result_flags, Flag} from "./flags";

// bottom 4 bits
const low_nibble = (value: uint8): number => value & 0xF;

// whether one is negative and the other isn't, when treated as signed
const signs_differ = (left: uint8, right: uint8): boolean => ((left ^ right) & 0x80) !== 0;

// adds a value and carry to a
export const alu_add = (state: Z80State, value: uint8, carry: BoolNum): void => {
    const result_raw = state.a + value + carry;
    const result = to_uint8(result_raw);

    let flags = compute_result_flags(result);

    // carry out of the bottom 4 bits
    if (low_nibble(state.a) + low_nibble(value) + carry > 0xF) {
        flags |= Flag.HALF_CARRY;
    }

    // both inputs have the same sign, but the result doesn't
    if (!signs_differ(state.a, value) && signs_differ(state.a, result)) {
        flags |= Flag.OVERFLOW;
    }

    // carry out of all 8 bits
    if (result_raw > 0xFF) {
        flags |= Flag.CARRY;
    }

    state.a = result;
    state.f = to_uint8(flags);
};

// subtracts a value and carry from a
export const alu_subtract = (state: Z80State, value: uint8, carry: BoolNum): void => {
    const result_raw = state.a - value - carry;
    const result = to_uint8(result_raw);

    let flags = compute_result_flags(result);
    flags |= Flag.SUBTRACT;

    // borrow out of the bottom 4 bits
    if (low_nibble(state.a) - low_nibble(value) - carry < 0) {
        flags |= Flag.HALF_CARRY;
    }

    // both inputs have different signs, and the result has a different sign than a
    if (signs_differ(state.a, value) && signs_differ(state.a, result)) {
        flags |= Flag.OVERFLOW;
    }

    // borrow out of all 8 bits
    if (result_raw < 0) {
        flags |= Flag.CARRY;
    }

    state.a = result;
    state.f = to_uint8(flags);
}

// same as alu_subtract with a carry of 0, but doesn't write to a
export const alu_compare = (state: Z80State, value: uint8): void => {
    const a = state.a;
    alu_subtract(state, value, 0);
    state.a = a;
}

// bitwise and
export const alu_and = (state: Z80State, value: uint8): void => {
    const result = to_uint8(state.a & value);

    let flags = compute_result_flags(result);
    flags |= Flag.HALF_CARRY;
    flags |= compute_parity_flag(result);

    state.a = result;
    state.f = to_uint8(flags);
}

// bitwise or
export const alu_or = (state: Z80State, value: uint8): void => {
    const result = to_uint8(state.a | value);

    let flags = compute_result_flags(result);
    flags |= compute_parity_flag(result);

    state.a = result;
    state.f = to_uint8(flags);
}

// bitwise xor
export const alu_xor = (state: Z80State, value: uint8): void => {
    const result = to_uint8(state.a ^ value);

    let flags = compute_result_flags(result);
    flags |= compute_parity_flag(result);

    state.a = result;
    state.f = to_uint8(flags);
}
