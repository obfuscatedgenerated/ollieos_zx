// connects the z80 core to the tests. this is the only test file that knows about the core
import type { TestBus } from "./bus";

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
    // TODO: create the core with this bus, and return an object that maps its registers to CpuState
    throw new Error("The CPU isn't connected yet. Fill in create_cpu in test/cpu.ts.");
};
