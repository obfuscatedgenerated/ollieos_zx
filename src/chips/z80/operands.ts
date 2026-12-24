import {to_uint16, to_uint8, uint16, uint8} from "../../types";
import {Z80State} from "./state";
import {Bus} from "./bus";

export const get_operand = (state: Z80State, bus: Bus, index: number): uint8 => {
    switch (index) {
        case 0: return state.b;
        case 1: return state.c;
        case 2: return state.d;
        case 3: return state.e;
        case 4: return state.h;
        case 5: return state.l;
        case 6: return bus.read_memory(to_uint16((state.h << 8) | state.l));
        case 7: return state.a;
        default: throw new Error(`Invalid operand index ${index}`);
    }
};

export const set_operand = (state: Z80State, bus: Bus, index: number, value: uint8): void => {
    switch (index) {
        case 0: state.b = value; break;
        case 1: state.c = value; break;
        case 2: state.d = value; break;
        case 3: state.e = value; break;
        case 4: state.h = value; break;
        case 5: state.l = value; break;
        case 6: bus.write_memory(to_uint16((state.h << 8) | state.l), value); break;
        case 7: state.a = value; break;
        default: throw new Error(`Invalid operand index ${index}`);
    }
};

// the index that means the memory HL points to, rather than a register
export const OPERAND_AT_HL = 6;

// bits 3-5 of the opcode, usually the destination
export const get_high_index = (opcode: number): number => (opcode >> 3) & 7;

// bits 0-2 of the opcode, usually the source
export const get_low_index = (opcode: number): number => opcode & 7;

// pairs encoded as a 2-bit index in the opcode (BC, DE, HL, as well as SP)
export enum Pair {
    BC = 0,
    DE = 1,
    HL = 2,
    SP = 3
}

export const get_pair = (state: Z80State, index: Pair): uint16 => {
    switch (index) {
        case Pair.BC: return to_uint16((state.b << 8) | state.c);
        case Pair.DE: return to_uint16((state.d << 8) | state.e);
        case Pair.HL: return to_uint16((state.h << 8) | state.l);
        case Pair.SP: return state.sp;
        default: throw new Error(`Invalid pair index ${index}`);
    }
};

export const set_pair = (state: Z80State, index: Pair, value: uint16): void => {
    switch (index) {
        case Pair.BC: state.b = to_uint8(value >> 8); state.c = to_uint8(value); break;
        case Pair.DE: state.d = to_uint8(value >> 8); state.e = to_uint8(value); break;
        case Pair.HL: state.h = to_uint8(value >> 8); state.l = to_uint8(value); break;
        case Pair.SP: state.sp = value; break;
        default: throw new Error(`Invalid pair index ${index}`);
    }
};

// bits 4-5 of the opcode
export const get_pair_index = (opcode: number): Pair => (opcode >> 4) & 3 as Pair;

// accumulator and flags as a pair, PUSH and POP use this for index 3 instead of SP
export const get_af = (state: Z80State): uint16 => to_uint16((state.a << 8) | state.f);
