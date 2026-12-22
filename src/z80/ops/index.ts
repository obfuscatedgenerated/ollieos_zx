import {Z80State} from "../state";
import {Bus} from "../bus";
import {uint8} from "../../types";

export type OpHandler = (state: Z80State, bus: Bus, opcode: uint8) => number;

const str_opcode = (opcode: number) => opcode.toString(16).toUpperCase().padStart(2, "0");

const unknown_opcode: OpHandler = (state, bus, opcode) => {
    throw new Error(`Unknown opcode 0x${str_opcode(opcode)}`);
};

const handlers = new Array<OpHandler>(256).fill(unknown_opcode);

const register = (opcode: number, handler: OpHandler) => {
    if (handlers[opcode] !== unknown_opcode) {
        if (opcode >= 256) {
            throw new Error(`Opcode 0x${str_opcode(opcode)} out of range`);
        }

        throw new Error(`Opcode 0x${str_opcode(opcode)} is already registered`);
    }

    handlers[opcode] = handler;
};

// NOP
register(0x00, () => 4);

export const handle: OpHandler = (state, bus, opcode) => (handlers[opcode])(state, bus, opcode);
