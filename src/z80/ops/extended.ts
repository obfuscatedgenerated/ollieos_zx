import {create_op_table, OpHandler, register} from "./registry";
import {fetch_opcode, fetch_word} from "../fetch";
import {get_pair, get_pair_index, set_pair} from "../operands";
import {read_word, write_word} from "../words";

const table = create_op_table("ED");

// writes a pair to a fixed address
const store_pair_at_address: OpHandler = (state, bus, opcode) => {
    const address = fetch_word(state, bus);

    const index = get_pair_index(opcode);
    const pair = get_pair(state, index);

    write_word(bus, address, pair);

    return 20;
};

// reads a pair from a fixed address
const load_pair_from_address: OpHandler = (state, bus, opcode) => {
    const address = fetch_word(state, bus);

    const index = get_pair_index(opcode);
    const pair = read_word(bus, address);

    set_pair(state, index, pair);

    return 20;
};

export const register_extended = () => {
    table.register_range(0x43, 0x73, store_pair_at_address, 16); // LD (nn),rr
    table.register_range(0x4B, 0x7B, load_pair_from_address, 16); // LD rr,(nn)

    register(0xED, (state, bus) => {
        const op = fetch_opcode(state, bus);
        return table.handle(state, bus, op);
    });
};
