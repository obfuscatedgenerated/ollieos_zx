declare const width: unique symbol;

export type uint8 = number & { readonly [width]: 8 };
export type uint16 = number & { readonly [width]: 16 };

export const to_uint8 = (value: number): uint8 => (value & 0xFF) as uint8;
export const to_uint16 = (value: number): uint16 => (value & 0xFFFF) as uint16;
