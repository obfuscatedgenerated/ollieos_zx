import {OpHandler, register_range} from "./registry";
import {to_uint16} from "../../types";
import {get_pair, get_pair_index, set_pair} from "../operands";

// increments a pair by 1
export const handle_inc: OpHandler = (state, bus, opcode) => {
    const pair_index = get_pair_index(opcode);
    const pair_value = get_pair(state, pair_index);
    set_pair(state, pair_index, to_uint16(pair_value + 1));

    return 6;
}

// decrements a pair by 1
export const handle_dec: OpHandler = (state, bus, opcode) => {
    const pair_index = get_pair_index(opcode);
    const pair_value = get_pair(state, pair_index);
    set_pair(state, pair_index, to_uint16(pair_value - 1));

    return 6;
}

export const register_arithmetic = () => {
    register_range(0x03, 0x33, handle_inc, 16); // INC rr
    register_range(0x0B, 0x3B, handle_dec, 16); // DEC rr
}
