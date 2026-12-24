import {BoolNum, to_uint16, to_uint8, uint16, uint8} from "../../types";
import {Z80State} from "./state";
import {compute_pair_result_flags, compute_parity_flag, compute_result_flags, Flag, get_flag, has_flag} from "./flags";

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

// increment a value, setting flags but not changing the value itself
export const alu_increment = (state: Z80State, value: uint8): uint8 => {
    const result = to_uint8(value + 1);

    let flags = compute_result_flags(result);
    flags |= get_flag(state, Flag.CARRY); // preserve carry flag

    // carry out of the bottom 4 bits
    if (low_nibble(value) + 1 > 0xF) {
        flags |= Flag.HALF_CARRY;
    }

    // the value was 127, so incrementing it caused it to overflow to -128
    if (value === 0x7F) {
        flags |= Flag.OVERFLOW;
    }

    state.f = to_uint8(flags);

    return result;
}

// decrement a value, setting flags but not changing the value itself
export const alu_decrement = (state: Z80State, value: uint8): uint8 => {
    const result = to_uint8(value - 1);

    let flags = compute_result_flags(result);
    flags |= Flag.SUBTRACT;
    flags |= get_flag(state, Flag.CARRY); // preserve carry flag

    // borrow out of the bottom 4 bits
    if (low_nibble(value) - 1 < 0) {
        flags |= Flag.HALF_CARRY;
    }

    // the value was -128, so decrementing it caused it to overflow to 127
    if (value === 0x80) {
        flags |= Flag.OVERFLOW;
    }

    state.f = to_uint8(flags);

    return result;
}

// adds two pairs together, setting flags but not changing either pair
export const alu_add_pair = (state: Z80State, left: uint16, right: uint16): uint16 => {
    const result_raw = left + right;
    const result = to_uint16(result_raw);

    // preserve sign, zero, and overflow flags
    let flags = get_flag(state, Flag.SIGN | Flag.ZERO | Flag.OVERFLOW);

    // carry out of the bottom 12 bits
    if ((left & 0xFFF) + (right & 0xFFF) > 0xFFF) {
        flags |= Flag.HALF_CARRY;
    }

    // carry out of all 16 bits
    if (result_raw > 0xFFFF) {
        flags |= Flag.CARRY;
    }

    state.f = to_uint8(flags);

    return result;
}

// bottom 12 bits
const low_12_bits = (value: uint16): number => value & 0xFFF;

// whether one is negative and the other isn't, when treated as signed
const pair_signs_differ = (left: uint16, right: uint16): boolean => ((left ^ right) & 0x8000) !== 0;

// adds two pairs and carry, returning the result and setting every flag (unlike alu_add_pair)
export const alu_add_pair_with_carry = (state: Z80State, left: uint16, right: uint16, carry: BoolNum): uint16 => {
    const result_raw = left + right + carry;
    const result = to_uint16(result_raw);

    let flags = compute_pair_result_flags(result);

    // carry out of the bottom 12 bits
    if (low_12_bits(left) + low_12_bits(right) + carry > 0xFFF) {
        flags |= Flag.HALF_CARRY;
    }

    // both inputs have the same sign, but the result doesn't
    if (!pair_signs_differ(left, right) && pair_signs_differ(left, result)) {
        flags |= Flag.OVERFLOW;
    }

    // carry out of all 16 bits
    if (result_raw > 0xFFFF) {
        flags |= Flag.CARRY;
    }

    state.f = to_uint8(flags);

    return result;
};

// subtracts a pair and carry from another pair, returning the result and setting every flag
export const alu_subtract_pair_with_carry = (state: Z80State, left: uint16, right: uint16, carry: BoolNum): uint16 => {
    const result_raw = left - right - carry;
    const result = to_uint16(result_raw);

    let flags = compute_pair_result_flags(result);
    flags |= Flag.SUBTRACT;

    // borrow out of the bottom 12 bits
    if (low_12_bits(left) - low_12_bits(right) - carry < 0) {
        flags |= Flag.HALF_CARRY;
    }

    // both inputs have different signs, and the result has a different sign than left
    if (pair_signs_differ(left, right) && pair_signs_differ(left, result)) {
        flags |= Flag.OVERFLOW;
    }

    // borrow out of all 16 bits
    if (result_raw < 0) {
        flags |= Flag.CARRY;
    }

    state.f = to_uint8(flags);

    return result;
};
