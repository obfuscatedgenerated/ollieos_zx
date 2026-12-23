import {OpHandler, register_range} from "./registry";
import {get_high_index, get_low_index, get_operand, OPERAND_AT_HL, set_operand} from "../operands";

// LD r,r'
const load_register: OpHandler = (state, bus, opcode) => {
    const destination = get_high_index(opcode);
    const source = get_low_index(opcode);

    set_operand(state, bus, destination, get_operand(state, bus, source));

    const uses_memory = destination === OPERAND_AT_HL || source === OPERAND_AT_HL;
    return uses_memory ? 7 : 4;
};

export const register_loads = (): void => {
    // the gap at 0x76 is HALT, which takes the slot that would be LD (HL),(HL)
    register_range(0x40, 0x75, load_register);
    register_range(0x77, 0x7F, load_register);
};
