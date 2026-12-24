import {_internal_handle, create_op_table, OpHandler, OpTable, register_subtable} from "./registry";
import {
    get_high_index,
    get_low_index,
    get_operand,
    get_pair,
    OPERAND_AT_HL,
    Pair,
    set_operand,
    set_pair
} from "../operands";
import {to_uint16, to_uint8, uint16, uint8} from "../../../types";
import {Z80State} from "../state";
import {Bus} from "../bus";
import {fetch_byte, fetch_offset} from "../fetch";
import {alu_decrement, alu_increment} from "../alu";
import {ALUOperation, run_alu_operation} from "./arithmetic";
import {rotate_or_shift, test_bit} from "./bits";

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

    // the memory ops have an extra offset byte and use the real h and l, so the swap can't handle them

    // loads a register from the memory at the index address
    const load_operand: OpHandler = (state, bus, opcode) => {
        const address = get_address(state, bus);
        set_operand(state, bus, get_high_index(opcode), bus.read_memory(address));

        return 19;
    };

    // writes a register to the memory at the index address
    const store_operand: OpHandler = (state, bus, opcode) => {
        const address = get_address(state, bus);
        bus.write_memory(address, get_operand(state, bus, get_low_index(opcode)));

        return 19;
    };

    // writes the next byte to the memory at the index address
    const store_immediate: OpHandler = (state, bus, opcode) => {
        // the offset comes before the value
        const address = get_address(state, bus);
        bus.write_memory(address, fetch_byte(state, bus));

        return 19;
    };

    // increments the memory at the index address by 1
    const increment_memory: OpHandler = (state, bus, opcode) => {
        const address = get_address(state, bus);
        bus.write_memory(address, alu_increment(state, bus.read_memory(address)));

        return 23;
    };

    // decrements the memory at the index address by 1
    const decrement_memory: OpHandler = (state, bus, opcode) => {
        const address = get_address(state, bus);
        bus.write_memory(address, alu_decrement(state, bus.read_memory(address)));

        return 23;
    };

    // runs an ALU operation on a and the memory at the index address
    const alu_memory: OpHandler = (state, bus, opcode) => {
        const address = get_address(state, bus);
        const operation = get_high_index(opcode) as ALUOperation;
        run_alu_operation(state, operation, bus.read_memory(address));

        return 19;
    };

    // runs an instruction from the CB table on the memory at the index address
    const handle_indexed_bit_prefix: OpHandler = (state, bus, opcode) => {
        // the offset comes before the opcode, and r doesn't count this opcode
        const address = get_address(state, bus);
        const cb_opcode = fetch_byte(state, bus);
        const group = cb_opcode >> 6;

        const value = bus.read_memory(address);

        // operation for group 0, bit number for the rest
        const op_or_bit = get_high_index(cb_opcode);

        let result: uint8;
        switch (group) {
            case 0: // rotate/shift
                result = rotate_or_shift(state, op_or_bit, value);
                break;
            case 1: // BIT
                test_bit(state, value, op_or_bit);
                return 20;
            case 2: // RES
                result = to_uint8(value & ~(1 << op_or_bit));
                break;
            case 3: // SET
                result = to_uint8(value | (1 << op_or_bit));
                break;
            default:
                throw new Error(`Invalid ${name} CB group ${group}`);
        }

        bus.write_memory(address, result);

        // the result is also copied to a register, unless it's the usual (HL) index (undocumented)
        const copy_index = get_low_index(cb_opcode);
        if (copy_index !== OPERAND_AT_HL) {
            set_operand(state, bus, copy_index, result);
        }

        return 23;
    };

    const table = create_op_table(name, swapped_handler);

    // most ops use the swap (so set as fallback/default) but these 5 dont
    table.register(0xD9, plain_handler); // EXX
    table.register(0xEB, plain_handler); // EX DE,HL
    table.register(0xDD, plain_handler); // DD prefix
    table.register(0xED, plain_handler); // ED prefix
    table.register(0xFD, plain_handler); // FD prefix

    // the gaps at 0x76 are HALT, which uses the swap (IX here means IX or IY)
    table.register_range(0x46, 0x6E, load_operand, 8); // LD r,(IX+d)
    table.register(0x7E, load_operand); // LD r,(IX+d)
    table.register_range(0x70, 0x75, store_operand); // LD (IX+d),r
    table.register(0x77, store_operand); // LD (IX+d),r
    table.register(0x36, store_immediate); // LD (IX+d),n

    table.register(0x34, increment_memory); // INC (IX+d)
    table.register(0x35, decrement_memory); // DEC (IX+d)
    table.register_range(0x86, 0xBE, alu_memory, 8); // ADD/ADC/SUB/SBC/AND/XOR/OR/CP A,(IX+d)

    table.register(0xCB, handle_indexed_bit_prefix); // CB prefix

    return table;
};

export const register_indexed = () => {
    register_subtable(0xDD, create_index_table("DD", "ix")); // IX prefix
    register_subtable(0xFD, create_index_table("FD", "iy")); // IY prefix
};
