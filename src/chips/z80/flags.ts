import {Z80State} from "./state";
import {BoolNum, to_uint8, uint16, uint8} from "../../types";

export enum Flag {
    CARRY = 0x01,
    SUBTRACT = 0x02,
    // same bit on purpose, just makes it more readable when used
    PARITY = 0x04,
    OVERFLOW = 0x04,
    HALF_CARRY = 0x10,
    ZERO = 0x40,
    SIGN = 0x80
}

export const get_flag = (state: Z80State, flag: Flag): BoolNum => {
    return (state.f & flag) as BoolNum;
}

export const has_flag = (state: Z80State, flag: Flag): boolean => {
    return get_flag(state, flag) !== 0;
};

export const has_all_flags = (state: Z80State, flags: Flag): boolean => {
    return (state.f & flags) === flags;
};

export const set_flag = (state: Z80State, flags: Flag): void => {
    state.f = to_uint8(state.f | flags);
};

export const clear_flag = (state: Z80State, flags: Flag): void => {
    state.f = to_uint8(state.f & ~flags);
};

export const toggle_flag = (state: Z80State, flags: Flag): void => {
    state.f = to_uint8(state.f ^ flags);
};

export const clear_all_flags = (state: Z80State) => {
    state.f = 0 as uint8;
};

export const compute_result_flags = (value: uint8) => {
    if (value === 0) {
        return Flag.ZERO;
    }

    // if 0x80 is in result, then set flag 0x80 (convenient!)
    return value & Flag.SIGN;
};

// sign and zero for a 16 bit result
export const compute_pair_result_flags = (value: uint16): number => {
    if (value === 0) {
        return Flag.ZERO;
    }

    return (value & 0x8000) !== 0 ? Flag.SIGN : 0;
};

export const compute_parity_flag = (value: uint8) => {
    let parity = 0;
    for (let bit = 0; bit < 8; bit++) {
        if ((value & (1 << bit)) !== 0) {
            parity++;
        }
    }

    return (parity % 2 === 0) ? Flag.PARITY : 0;
};
