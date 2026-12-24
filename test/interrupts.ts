// the opcode tests never interrupt the cpu, so these cover it instead
import assert from "node:assert/strict";
import test from "node:test";
import { create_state, interrupt, step, type Z80State } from "../src/chips/z80";
import { InterruptMode, to_uint16, to_uint8 } from "../src/types";
import { TestBus } from "./bus";

const PROGRAM_ADDRESS = 0x8000;
const STACK_ADDRESS = 0xF000;

const OP_NOP = 0x00;
const OP_HALT = 0x76;
const OP_RET = 0xC9;
const OP_DI = 0xF3;
const OP_EI = 0xFB;
const OP_RST_10 = 0xD7;
const OP_LDIR = [0xED, 0xB0];

/** Makes a CPU that's about to run some bytes, with interrupts on and in mode 1 unless changed. */
const prepare = (program: number[], changes: Partial<Z80State> = {}): { state: Z80State; bus: TestBus } => {
    const bus = new TestBus();
    program.forEach((byte, offset) => bus.write_memory(PROGRAM_ADDRESS + offset, byte));

    const state: Z80State = {
        ...create_state(),
        pc: to_uint16(PROGRAM_ADDRESS),
        sp: to_uint16(STACK_ADDRESS),
        im: InterruptMode.FIXED,
        iff1: 1,
        iff2: 1,
        ...changes,
    };

    return {state, bus};
};

const write_word = (bus: TestBus, address: number, value: number): void => {
    bus.write_memory(address, value & 0xFF);
    bus.write_memory(address + 1, value >> 8);
};

const read_top_of_stack = (state: Z80State, bus: TestBus): number => {
    return bus.read_memory(state.sp) | (bus.read_memory(state.sp + 1) << 8);
};

/** Checks that an interrupt went to an address, and that RET would go back to where it came from. */
const assert_jumped = (state: Z80State, bus: TestBus, target: number, return_address: number): void => {
    assert.equal(state.pc, target, "pc should be at the handler");
    assert.equal(state.sp, STACK_ADDRESS - 2, "only the return address should be pushed");
    assert.equal(read_top_of_stack(state, bus), return_address, "the return address should be on the stack");
};

test("does nothing when interrupts are off", () => {
    const {state, bus} = prepare([OP_NOP], {iff1: 0, halted: true});
    const before = {...state};

    assert.equal(interrupt(state, bus), 0, "cycles");
    assert.deepEqual(state, before);
});

test("mode 1 calls 0x0038", () => {
    const {state, bus} = prepare([OP_NOP]);

    assert.equal(interrupt(state, bus), 13, "cycles");
    assert_jumped(state, bus, 0x0038, PROGRAM_ADDRESS);
});

test("mode 0 runs RST 0x38 when no device answers", () => {
    const {state, bus} = prepare([OP_NOP], {im: InterruptMode.DEVICE});

    assert.equal(interrupt(state, bus), 13, "cycles");
    assert_jumped(state, bus, 0x0038, PROGRAM_ADDRESS);
});

test("mode 0 runs the opcode from the device", () => {
    const {state, bus} = prepare([OP_NOP], {im: InterruptMode.DEVICE});

    assert.equal(interrupt(state, bus, to_uint8(OP_RST_10)), 13, "cycles");
    assert_jumped(state, bus, 0x0010, PROGRAM_ADDRESS);
});

test("mode 2 looks up the handler with 0xFF when no device answers", () => {
    const {state, bus} = prepare([OP_NOP], {im: InterruptMode.VECTOR, i: to_uint8(0x90)});
    write_word(bus, 0x90FF, 0x1234);

    assert.equal(interrupt(state, bus), 19, "cycles");
    assert_jumped(state, bus, 0x1234, PROGRAM_ADDRESS);
});

test("mode 2 looks up the handler with the byte from the device", () => {
    const {state, bus} = prepare([OP_NOP], {im: InterruptMode.VECTOR, i: to_uint8(0x90)});
    write_word(bus, 0x9020, 0x1234);

    assert.equal(interrupt(state, bus, to_uint8(0x20)), 19, "cycles");
    assert_jumped(state, bus, 0x1234, PROGRAM_ADDRESS);
});

test("turns interrupts off, so the handler isn't interrupted", () => {
    const {state, bus} = prepare([OP_NOP]);
    interrupt(state, bus);

    assert.equal(state.iff1, 0, "iff1");
    assert.equal(state.iff2, 0, "iff2");
    assert.equal(interrupt(state, bus), 0, "a second interrupt should be ignored");
});

test("adds 1 to the low 7 bits of r", () => {
    const {state, bus} = prepare([OP_NOP], {r: to_uint8(0xFF)});
    interrupt(state, bus);

    assert.equal(state.r, 0x80);
});

test("HALT waits without moving, but time and r still pass", () => {
    const {state, bus} = prepare([OP_HALT, OP_NOP]);
    step(state, bus);
    const {pc, r} = state;

    assert.equal(step(state, bus), 4, "cycles");
    assert.equal(state.pc, pc, "pc");
    assert.equal(state.r, r + 1, "r");
    assert.equal(state.halted, true, "halted");
});

test("an interrupt wakes HALT, and returns to the instruction after it", () => {
    const {state, bus} = prepare([OP_HALT, OP_NOP]);
    step(state, bus);
    interrupt(state, bus);

    assert.equal(state.halted, false, "halted");
    assert_jumped(state, bus, 0x0038, PROGRAM_ADDRESS + 1);
});

test("EI takes effect after the next instruction", () => {
    const {state, bus} = prepare([OP_EI, OP_NOP, OP_NOP], {iff1: 0, iff2: 0});
    step(state, bus);
    assert.equal(interrupt(state, bus), 0, "straight after EI should be ignored");

    step(state, bus);
    assert.equal(interrupt(state, bus), 13, "one instruction later should work");
    assert_jumped(state, bus, 0x0038, PROGRAM_ADDRESS + 2);
});

test("a handler ending in EI, RET gets out before the next interrupt", () => {
    const {state, bus} = prepare([OP_NOP]);
    bus.write_memory(0x0038, OP_EI);
    bus.write_memory(0x0039, OP_RET);

    interrupt(state, bus);
    step(state, bus);
    assert.equal(interrupt(state, bus), 0, "between EI and RET should be ignored");

    step(state, bus);
    assert.equal(state.pc, PROGRAM_ADDRESS, "should be back in the program");
    assert.equal(state.sp, STACK_ADDRESS, "the stack should be empty again");
    assert.equal(interrupt(state, bus), 13, "after RET should work");
});

test("DI turns interrupts off straight away", () => {
    const {state, bus} = prepare([OP_DI, OP_NOP]);
    step(state, bus);

    assert.equal(interrupt(state, bus), 0);
});

test("an interrupt in the middle of LDIR returns to finish it", () => {
    const {state, bus} = prepare(OP_LDIR, {h: to_uint8(0xA0), d: to_uint8(0xB0), c: to_uint8(3)});
    step(state, bus);
    interrupt(state, bus);

    assert.equal(state.c, 2, "one byte should be copied so far");
    assert_jumped(state, bus, 0x0038, PROGRAM_ADDRESS);
});
