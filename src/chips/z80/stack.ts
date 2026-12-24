import {Z80State} from "./state";
import {Bus} from "./bus";
import {to_uint16, to_uint8, uint16} from "../../types";

// the stack grows downwards, so the high byte goes first to leave the low byte at the lower address
export const stack_push = (state: Z80State, bus: Bus, value: uint16): void => {
    state.sp = to_uint16(state.sp - 1);
    bus.write_memory(state.sp, to_uint8(value >> 8));

    state.sp = to_uint16(state.sp - 1);
    bus.write_memory(state.sp, to_uint8(value));
};

export const stack_pop = (state: Z80State, bus: Bus): uint16 => {
    const low = bus.read_memory(state.sp);
    state.sp = to_uint16(state.sp + 1);

    const high = bus.read_memory(state.sp);
    state.sp = to_uint16(state.sp + 1);

    return to_uint16((high << 8) | low);
};
