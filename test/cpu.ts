// connects the z80 core to the tests. this is the only test file that knows about the core
import type { TestBus } from "./bus";
import {create_state} from "../src/chips/z80/state";
import {step} from "../src/chips/z80/cpu";

/**
 * Registers as the test data names them. Names ending in _ are the shadow pairs, as 16 bit values.
 */
export interface CpuState {
    a: number;
    f: number;
    b: number;
    c: number;
    d: number;
    e: number;
    h: number;
    l: number;
    i: number;
    r: number;
    ix: number;
    iy: number;
    sp: number;
    pc: number;
    af_: number;
    bc_: number;
    de_: number;
    hl_: number;
    im: number;
    iff1: number;
    iff2: number;
}

export interface TestCpu {
    /** Sets every register. Called before each case, so it must also clear any halted or pending interrupt state. */
    load_state(state: CpuState): void;

    /** Runs one whole instruction, prefixes included, and returns the cycles it took. */
    step(): number;

    /** Reads every register back. */
    save_state(): CpuState;
}

export const create_cpu = (bus: TestBus): TestCpu => {
    const state = create_state();
    const cpu_bus = bus;

    return {
        load_state: (initial) => {
            Object.assign(state, initial);
            state.halted = false;
        },
        step: () => step(state, cpu_bus),
        save_state: () => state,
    };
};
