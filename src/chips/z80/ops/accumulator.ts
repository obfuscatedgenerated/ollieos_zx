import {OpHandler, register} from "./registry";
import {to_uint8} from "../../../types";
import {Z80State} from "../state";
import {compute_parity_flag, compute_result_flags, Flag, has_flag} from "../flags";

// the flags that nothing in this file changes, except DAA
const get_kept_flags = (state: Z80State): number => state.f & (Flag.SIGN | Flag.ZERO | Flag.PARITY);

// rotates A left, the top bit wraps round to the bottom and is copied to carry
const rotate_a_left: OpHandler = (state) => {
    const top_bit = state.a >> 7;

    state.f = to_uint8(get_kept_flags(state) | (top_bit ? Flag.CARRY : 0));
    state.a = to_uint8((state.a << 1) | top_bit);

    return 4;
};

// rotates A right, the bottom bit wraps round to the top and is copied to carry
const rotate_a_right: OpHandler = (state) => {
    const bottom_bit = state.a & 1;

    state.f = to_uint8(get_kept_flags(state) | (bottom_bit ? Flag.CARRY : 0));
    state.a = to_uint8((state.a >> 1) | (bottom_bit << 7));

    return 4;
};

// rotates A left, the old carry goes in the bottom and the top bit goes to carry
const rotate_a_left_through_carry: OpHandler = (state) => {
    const old_carry = has_flag(state, Flag.CARRY) ? 1 : 0;
    const top_bit = state.a >> 7;

    state.f = to_uint8(get_kept_flags(state) | (top_bit ? Flag.CARRY : 0));
    state.a = to_uint8((state.a << 1) | old_carry);

    return 4;
};

// rotates A right, the old carry goes in the top and the bottom bit goes to carry
const rotate_a_right_through_carry: OpHandler = (state) => {
    const old_carry = has_flag(state, Flag.CARRY) ? 1 : 0;
    const bottom_bit = state.a & 1;

    state.f = to_uint8(get_kept_flags(state) | (bottom_bit ? Flag.CARRY : 0));
    state.a = to_uint8((state.a >> 1) | (old_carry << 7));

    return 4;
};

// corrects A after adding or subtracting decimal numbers stored as one digit per 4 bits (BCD)
const decimal_adjust: OpHandler = (state) => {
    const was_subtract = has_flag(state, Flag.SUBTRACT);
    let correction = 0;
    let carry_flag = 0;

    // the low digit went past 9
    if (has_flag(state, Flag.HALF_CARRY) || (state.a & 0xF) > 9) {
        correction += 0x06;
    }

    // the high digit went past 9
    if (has_flag(state, Flag.CARRY) || state.a > 0x99) {
        correction += 0x60;
        carry_flag = Flag.CARRY;
    }

    const result = to_uint8(was_subtract ? state.a - correction : state.a + correction);

    let flags = compute_result_flags(result) | compute_parity_flag(result) | carry_flag;

    // the correction changed bit 4, so it carried or borrowed between the digits
    if (((state.a ^ result) & 0x10) !== 0) {
        flags |= Flag.HALF_CARRY;
    }

    if (was_subtract) {
        flags |= Flag.SUBTRACT;
    }

    state.a = result;
    state.f = to_uint8(flags);

    return 4;
};

// flips every bit of A
const complement_a: OpHandler = (state) => {
    state.a = to_uint8(~state.a);
    state.f = to_uint8(get_kept_flags(state) | (state.f & Flag.CARRY) | Flag.HALF_CARRY | Flag.SUBTRACT);

    return 4;
};

// turns the carry flag on
const set_carry: OpHandler = (state) => {
    state.f = to_uint8(get_kept_flags(state) | Flag.CARRY);

    return 4;
};

// flips the carry flag, half-carry gets the old carry
const flip_carry: OpHandler = (state) => {
    const new_flag = has_flag(state, Flag.CARRY) ? Flag.HALF_CARRY : Flag.CARRY;
    state.f = to_uint8(get_kept_flags(state) | new_flag);

    return 4;
};

export const register_accumulator = () => {
    register(0x07, rotate_a_left); // RLCA
    register(0x0F, rotate_a_right); // RRCA
    register(0x17, rotate_a_left_through_carry); // RLA
    register(0x1F, rotate_a_right_through_carry); // RRA

    register(0x27, decimal_adjust); // DAA
    register(0x2F, complement_a); // CPL
    register(0x37, set_carry); // SCF
    register(0x3F, flip_carry); // CCF
};
