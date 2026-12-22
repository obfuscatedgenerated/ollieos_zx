import {to_uint16, uint8} from "../types";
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
