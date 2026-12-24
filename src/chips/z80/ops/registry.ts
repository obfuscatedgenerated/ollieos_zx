import {Z80State} from "../state";
import {Bus} from "../bus";
import {uint8} from "../../../types";
import {fetch_opcode} from "../fetch";

// runs one instruction and returns the clock cycles it took
// each opcode fetch is 4, each other byte read or written is 3, plus any extra internal cycles
// e.g. LD B,C = 4, LD B,(HL) = 4 + 3, LD (HL),n = 4 + 3 + 3
export type OpHandler = (state: Z80State, bus: Bus, opcode: uint8) => number;

const str_opcode = (opcode: number) => opcode.toString(16).toUpperCase().padStart(2, "0");

export interface OpTable {
    register: (opcode: number, handler: OpHandler) => void;
    register_range: (first: number, last: number, handler: OpHandler, step?: number) => void;
    register_subtable: (root_opcode: number, subtable: OpTable) => void;
    handle: OpHandler;
}

// makes a table of 256 opcodes, the name is only used in errors
// opcodes that aren't registered go to the fallback, or throw if there isn't one
export const create_op_table = (name: string, fallback?: OpHandler): OpTable => {
    const unknown_opcode: OpHandler = (state, bus, opcode) => {
        throw new Error(`Unknown ${name} opcode 0x${str_opcode(opcode)}`);
    };

    const empty_slot = fallback ?? unknown_opcode;
    const handlers = new Array<OpHandler>(256).fill(empty_slot);

    const register = (opcode: number, handler: OpHandler): void => {
        if (opcode < 0 || opcode >= 256) {
            throw new Error(`${name} opcode 0x${str_opcode(opcode)} out of range`);
        }

        if (handlers[opcode] !== empty_slot) {
            throw new Error(`${name} opcode 0x${str_opcode(opcode)} is already registered`);
        }

        handlers[opcode] = handler;
    };

    const register_range = (first: number, last: number, handler: OpHandler, step: number = 1): void => {
        for (let opcode = first; opcode <= last; opcode += step) {
            register(opcode, handler);
        }
    };

    const register_subtable = (root_opcode: number, subtable: OpTable): void => {
        register(root_opcode, (state, bus) => {
            const op = fetch_opcode(state, bus);
            return subtable.handle(state, bus, op);
        });
    };

    const handle: OpHandler = (state, bus, opcode) => handlers[opcode](state, bus, opcode);

    return {register, register_range, register_subtable, handle};
};

// the main table, for opcodes without a prefix
export const {register, register_range, register_subtable, handle: _internal_handle} = create_op_table("main");
