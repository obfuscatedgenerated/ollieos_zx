import {OpHandler, register} from "./registry";
import {get_high_index, get_low_index, get_operand, OPERAND_AT_HL, set_operand} from "../operands";

const OP_HALT = 0x76;

// LD r,r'
const load_register: OpHandler = (state, bus, opcode) => {
    const destination = get_high_index(opcode);
    const source = get_low_index(opcode);

    set_operand(state, bus, destination, get_operand(state, bus, source));

    const uses_memory = destination === OPERAND_AT_HL || source === OPERAND_AT_HL;
    return uses_memory ? 7 : 4;
};

export const register_loads = (): void => {
    for (let opcode = 0x40; opcode <= 0x7F; opcode++) {
        // HALT takes the slot that would be LD (HL),(HL)
        if (opcode !== OP_HALT) {
            register(opcode, load_register);
        }
    }
};
