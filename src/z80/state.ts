export type uint8 = number;
export type uint16 = number;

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
    a: 0,
    f: 0,
    b: 0,
    c: 0,
    d: 0,
    e: 0,
    h: 0,
    l: 0,
    ix: 0,
    iy: 0,
    sp: 0,
    pc: 0,
    af_: 0,
    bc_: 0,
    de_: 0,
    hl_: 0,
    i: 0,
    r: 0,
    im: IM_DEVICE,
    iff1: 0,
    iff2: 0,
});
