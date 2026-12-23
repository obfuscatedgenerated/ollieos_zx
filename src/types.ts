declare const width: unique symbol;

export type uint8 = number & { readonly [width]: 8 };
export type uint16 = number & { readonly [width]: 16 };

export const to_uint8 = (value: number): uint8 => (value & 0xFF) as uint8;
export const to_uint16 = (value: number): uint16 => (value & 0xFFFF) as uint16;

export enum InterruptMode {
    // runs an instruction supplied by the interrupting device (always RST 38 on a spectrum, so same as fixed)
    DEVICE = 0,

    // calls the fixed address 0x0038
    FIXED = 1,

    // calls an address looked up in a table, with i as the high byte of the table address
    VECTOR = 2
}

export type BoolNum = 0 | 1;
