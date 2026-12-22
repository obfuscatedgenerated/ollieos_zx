import {Z80State} from "./state";
import {Bus} from "./bus";
import {to_uint16, to_uint8} from "../types";

export const fetch_opcode = (state: Z80State, bus: Bus) => {
    const addr = state.pc;
    const opcode = bus.read_memory(addr);

    state.pc = to_uint16(addr + 1);
    state.r = to_uint8((state.r & 0x80) | ((state.r + 1) & 0x7F));

    return opcode;
}
