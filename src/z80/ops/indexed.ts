import {_internal_handle, create_op_table, OpHandler, OpTable, register_subtable} from "./registry";
import {get_pair, Pair, set_pair} from "../operands";
import {to_uint16, uint16} from "../../types";
import {Z80State} from "../state";
import {Bus} from "../bus";
import {fetch_offset} from "../fetch";

const create_index_table = (name: string, index_reg: "ix" | "iy"): OpTable => {
    // set hl = ix or iy and call original handler, then swap back
    const swapped_handler: OpHandler = (state, bus, opcode) => {
        const old_hl = get_pair(state, Pair.HL);
        set_pair(state, Pair.HL, state[index_reg]);

        const cycles = _internal_handle(state, bus, opcode);

        state[index_reg] = get_pair(state, Pair.HL);
        set_pair(state, Pair.HL, old_hl);

        return cycles + 4;
    };

    const plain_handler: OpHandler = (state, bus, opcode) => _internal_handle(state, bus, opcode) + 4;

    // address for (ix+d) or (iy+d), where d is the signed next byte
    const get_address = (state: Z80State, bus: Bus): uint16 => {
        const offset = fetch_offset(state, bus);

        return to_uint16(state[index_reg] + offset);
    };

    const table = create_op_table(name, swapped_handler);

    // most ops use the swap (so set as fallback/default) but these 5 dont
    table.register(0xD9, plain_handler); // EXX
    table.register(0xEB, plain_handler); // EX DE,HL
    table.register(0xDD, plain_handler); // DD prefix
    table.register(0xED, plain_handler); // ED prefix
    table.register(0xFD, plain_handler); // FD prefix

    return table;
};

export const register_indexed = () => {
    register_subtable(0xDD, create_index_table("DD", "ix")); // IX prefix
    register_subtable(0xFD, create_index_table("FD", "iy")); // IY prefix
};
