import {Z80State} from "./state";
import {Bus} from "./bus";
import {fetch_opcode} from "./fetch";
import {handle} from "./ops";

export const step = (state: Z80State, bus: Bus) => {
    const opcode = fetch_opcode(state, bus);
    return handle(state, bus, opcode);
}
