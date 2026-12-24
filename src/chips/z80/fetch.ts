import {Z80State} from "./state";
import {Bus} from "./bus";
import {to_uint16, to_uint8, uint16, uint8} from "../../types";

// reads the byte at pc and moves past it
export const fetch_byte = (state: Z80State, bus: Bus): uint8 => {
    const value = bus.read_memory(state.pc);
    state.pc = to_uint16(state.pc + 1);

    return value;
};

export const increment_r = (state: Z80State) => state.r = to_uint8((state.r & 0x80) | ((state.r + 1) & 0x7F));

// same as a byte, but also counted by r
export const fetch_opcode = (state: Z80State, bus: Bus): uint8 => {
    increment_r(state);
    return fetch_byte(state, bus);
};

// two bytes, low byte first
export const fetch_word = (state: Z80State, bus: Bus): uint16 => {
    const low = fetch_byte(state, bus);
    const high = fetch_byte(state, bus);

    return to_uint16((high << 8) | low);
};

// one signed byte, -128 to 127
export const fetch_offset = (state: Z80State, bus: Bus): number => {
    const value = fetch_byte(state, bus);

    return value < 0x80 ? value : value - 0x100;
};
