import {Z80State} from "../state";
import {Flag, has_flag} from "../flags";
import {OpHandler, register, register_range} from "./registry";
import {get_high_index, get_pair, Pair} from "../operands";
import {fetch_offset, fetch_word} from "../fetch";
import {stack_pop, stack_push} from "../stack";
import {to_uint16, to_uint8} from "../../../types";

enum Condition {
    // not zero
    NZ = 0,
    // zero
    Z = 1,
    // not carry
    NC = 2,
    // carry
    C = 3,
    // parity odd
    PO = 4,
    // parity even
    PE = 5,
    // positive (sign bit not set)
    P = 6,
    // negative (sign bit set)
    M = 7
}

const evaluate_condition = (state: Z80State, condition: Condition): boolean => {
    switch (condition) {
        case Condition.NZ: return !has_flag(state, Flag.ZERO);
        case Condition.Z: return has_flag(state, Flag.ZERO);
        case Condition.NC: return !has_flag(state, Flag.CARRY);
        case Condition.C: return has_flag(state, Flag.CARRY);
        case Condition.PO: return !has_flag(state, Flag.PARITY);
        case Condition.PE: return has_flag(state, Flag.PARITY);
        case Condition.P: return !has_flag(state, Flag.SIGN);
        case Condition.M: return has_flag(state, Flag.SIGN);
        default: throw new Error(`Invalid condition ${condition}`);
    }
}

// jump to address if condition holds
const handle_jp_cond: OpHandler = (state, bus, opcode) => {
    const condition = get_high_index(opcode) as Condition;
    const target_addr = fetch_word(state, bus);

    if (evaluate_condition(state, condition)) {
        state.pc = target_addr;
    }

    return 10;
}

// unconditional jump to address
const handle_jp_uncond: OpHandler = (state, bus, opcode) => {
    const target_addr = fetch_word(state, bus);
    state.pc = target_addr;
    return 10;
}

// unconditional jump to address in hl
const handle_jp_hl: OpHandler = (state, bus, opcode) => {
    state.pc = get_pair(state, Pair.HL);
    return 4;
}

// jumps a relative offset from the next instruction if the condition holds
const handle_jr_cond: OpHandler = (state, bus, opcode) => {
    const condition = get_high_index(opcode) - 4 as Condition;
    const offset = fetch_offset(state, bus);

    if (evaluate_condition(state, condition)) {
        state.pc = to_uint16(state.pc + offset);
        return 12;
    }

    return 7;
}

// unconditionally jump a relative offset from the next instruction
const handle_jr_uncond: OpHandler = (state, bus, opcode) => {
    const offset = fetch_offset(state, bus);
    state.pc = to_uint16(state.pc + offset);
    return 12;
}

// pushes the address of the next instruction, then jumps (for functions) if the condition holds
const handle_call_cond: OpHandler = (state, bus, opcode) => {
    const condition = get_high_index(opcode) as Condition;
    const target_addr = fetch_word(state, bus);

    if (evaluate_condition(state, condition)) {
        stack_push(state, bus, state.pc);
        state.pc = target_addr;
        return 17;
    }

    return 10;
}

// unconditional call
const handle_call_uncond: OpHandler = (state, bus, opcode) => {
    const target_addr = fetch_word(state, bus);
    stack_push(state, bus, state.pc);
    state.pc = target_addr;
    return 17;
}

// pops the return address off the stack and jumps to it (for returning from functions) if the condition holds
const handle_ret_cond: OpHandler = (state, bus, opcode) => {
    const condition = get_high_index(opcode) as Condition;

    if (evaluate_condition(state, condition)) {
        const target_addr = stack_pop(state, bus);
        state.pc = target_addr;
        return 11;
    }

    return 5;
}

// unconditional return
const handle_ret_uncond: OpHandler = (state, bus, opcode) => {
    const target_addr = stack_pop(state, bus);
    state.pc = target_addr;
    return 10;
}

// decrement, jump if not zero
const handle_djnz: OpHandler = (state, bus, opcode) => {
    const offset = fetch_offset(state, bus);

    state.b = to_uint8(state.b - 1);

    if (state.b !== 0) {
        state.pc = to_uint16(state.pc + offset);
        return 13;
    }

    return 8;
}

// pushes the address of the next instruction, then jumps to one of 8 fixed addresses encoded in the opcode (a 1 byte CALL as a space optimisation)
const handle_rst: OpHandler = (state, bus, opcode) => {
    stack_push(state, bus, state.pc);
    state.pc = to_uint16(opcode & 0x38);
    return 11;
}

export const register_jumps = () => {
    register_range(0xC2, 0xFA, handle_jp_cond, 8); // JP cc,nn
    register_range(0xC4, 0xFC, handle_call_cond, 8); // CALL cc,nn
    register_range(0xC0, 0xF8, handle_ret_cond, 8); // RET cc
    register_range(0x20, 0x38, handle_jr_cond, 8); // JR cc,e

    register(0xC3, handle_jp_uncond); // JP nn
    register(0xCD, handle_call_uncond); // CALL nn
    register(0xC9, handle_ret_uncond); // RET
    register(0x18, handle_jr_uncond); // JR e

    register(0x10, handle_djnz); // DJNZ e
    register_range(0xC7, 0xFF, handle_rst, 8); // RST p

    register(0xE9, handle_jp_hl); // JP (HL)
}
