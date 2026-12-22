import {to_uint16, to_uint8, uint16, uint8} from "../types";

// runs an instruction supplied by the interrupting device (always RST 38 on a spectrum, so same as fixed)
export const IM_DEVICE = 0;

// calls the fixed address 0x0038
export const IM_FIXED = 1;

// calls an address looked up in a table, with i as the high byte of the table address
export const IM_VECTOR = 2;

export type InterruptMode = typeof IM_DEVICE | typeof IM_FIXED | typeof IM_VECTOR;

export type BoolNum = 0 | 1;

export interface Z80State {
    // accumulator
    a: uint8;

    // flags from previous op
    f: uint8;

    // general use, DJNZ loop count, high byte of BC
    b: uint8;

    // general use, port number for IN r,(C) and OUT (C),r, low byte of BC
    c: uint8;

    // general use, high byte of DE
    d: uint8;

    // general use, low byte of DE
    e: uint8;

    // general use, high byte of HL (main memory pointer)
    h: uint8;

    // general use, low byte of HL (main memory pointer)
    l: uint8;

    // memory pointer with offset
    ix: uint16;

    // memory pointer with offset, relied on by the spectrum rom
    iy: uint16;

    // top of stack, grows downwards
    sp: uint16;

    // program counter
    pc: uint16;

    // shadow AF, swap with EX AF,AF'
    af_: uint16;

    // shadow BC, swapped together with EXX
    bc_: uint16;

    // shadow DE, swapped together with EXX
    de_: uint16;

    // shadow HL, swapped together with EXX
    hl_: uint16;

    // interrupt table address high byte
    i: uint8;

    // low 7 bits count opcode fetches, top bit only set by LD R,A
    r: uint8;

    // interrupt mode
    im: InterruptMode;

    // whether interrupts enabled
    iff1: BoolNum;

    // backup of iff1 restored by RETN
    iff2: BoolNum;
}

export const create_state = (): Z80State => ({
    a: to_uint8(0),
    f: to_uint8(0),
    b: to_uint8(0),
    c: to_uint8(0),
    d: to_uint8(0),
    e: to_uint8(0),
    h: to_uint8(0),
    l: to_uint8(0),
    ix: to_uint16(0),
    iy: to_uint16(0),
    sp: to_uint16(0),
    pc: to_uint16(0),
    af_: to_uint16(0),
    bc_: to_uint16(0),
    de_: to_uint16(0),
    hl_: to_uint16(0),
    i: to_uint8(0),
    r: to_uint8(0),
    im: IM_DEVICE,
    iff1: 0,
    iff2: 0,
});
