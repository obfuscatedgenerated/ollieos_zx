import {Z80State} from "../state";
import {Bus} from "../bus";
import {uint8} from "../../types";

// runs one instruction and returns the clock cycles it took
// each opcode fetch is 4, each other byte read or written is 3, plus any extra internal cycles
// e.g. LD B,C = 4, LD B,(HL) = 4 + 3, LD (HL),n = 4 + 3 + 3
export type OpHandler = (state: Z80State, bus: Bus, opcode: uint8) => number;

const str_opcode = (opcode: number) => opcode.toString(16).toUpperCase().padStart(2, "0");

const unknown_opcode: OpHandler = (state, bus, opcode) => {
    throw new Error(`Unknown opcode 0x${str_opcode(opcode)}`);
};

const handlers = new Array<OpHandler>(256).fill(unknown_opcode);

export const register = (opcode: number, handler: OpHandler) => {
    if (handlers[opcode] !== unknown_opcode) {
        if (opcode >= 256) {
            throw new Error(`Opcode 0x${str_opcode(opcode)} out of range`);
        }

        throw new Error(`Opcode 0x${str_opcode(opcode)} is already registered`);
    }

    handlers[opcode] = handler;
};

export const register_range = (first: number, last: number, handler: OpHandler, step: number = 1) => {
    for (let opcode = first; opcode <= last; opcode += step) {
        register(opcode, handler);
    }
};

export const _internal_handle: OpHandler = (state, bus, opcode) => (handlers[opcode])(state, bus, opcode);
