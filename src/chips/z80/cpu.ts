import {Z80State} from "./state";
import {Bus} from "./bus";
import {fetch_opcode, increment_r} from "./fetch";
import {handle} from "./ops";
import {InterruptMode, to_uint16, uint8} from "../../types";
import {stack_push} from "./stack";
import {read_word} from "./words";

// runs a step of computation, returning the cycles taken
export const step = (state: Z80State, bus: Bus) => {
    if (state.halted) {
        increment_r(state);
        return 4;
    }

    state.interrupt_delay = false;
    const opcode = fetch_opcode(state, bus);
    return handle(state, bus, opcode);
};

// asks the CPU to handle an interrupt, returning the cycles taken (0 if it was ignored)
export const interrupt = (state: Z80State, bus: Bus, device_byte: uint8 = 0xFF as uint8) => {
    if (state.iff1 === 0 || state.interrupt_delay) {
        // ignored
        return 0;
    }

    state.halted = false;
    state.iff1 = 0;
    state.iff2 = 0;

    increment_r(state);

    switch (state.im) {
        case InterruptMode.DEVICE: {
            const cycles = handle(state, bus, device_byte);
            return cycles + 2;
        }
        case InterruptMode.FIXED: {
            stack_push(state, bus, state.pc);
            state.pc = to_uint16(0x0038);
            return 13;
        }
        case InterruptMode.VECTOR: {
            stack_push(state, bus, state.pc);
            state.pc = 	read_word(bus, to_uint16((state.i << 8) | device_byte));
            return 19;
        }
    }
};
