import {OpHandler, register} from "./registry";
import {fetch_byte} from "../fetch";
import {to_uint16} from "../../../types";

// writes A to a port (the port address is A as the high byte, then the next byte as the low byte)
const output_a: OpHandler = (state, bus, opcode) => {
    const port = to_uint16((state.a << 8) | fetch_byte(state, bus));
    bus.write_port(port, state.a);

    return 11;
}

// reads a port into A (the port address is A as the high byte, then the next byte as the low byte)
const input_a: OpHandler = (state, bus, opcode) => {
    const port = to_uint16((state.a << 8) | fetch_byte(state, bus));
    state.a = bus.read_port(port);

    return 11;
}

const disable_interrupts: OpHandler = (state, bus, opcode) => {
    state.iff1 = 0;
    state.iff2 = 0;

    return 4;
}

const enable_interrupts: OpHandler = (state, bus, opcode) => {
    state.iff1 = 1;
    state.iff2 = 1;
    state.interrupt_delay = true;

    return 4;
}

const halt: OpHandler = (state, bus, opcode) => {
    state.halted = true;

    return 4;
}

export const register_control = () => {
    register(0xD3, output_a); // OUT (n),A
    register(0xDB, input_a); // IN A,(n)

    register(0xF3, disable_interrupts); // DI
    register(0xFB, enable_interrupts); // EI

    register(0x76, halt); // HALT
}
