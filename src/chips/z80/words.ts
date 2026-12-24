import {Bus} from "./bus";
import {to_uint16, to_uint8, uint16} from "../../types";

// reads two bytes, low byte first
export const read_word = (bus: Bus, address: uint16): uint16 => {
    const low = bus.read_memory(address);
    const high = bus.read_memory(to_uint16(address + 1));

    return to_uint16((high << 8) | low);
};

// writes two bytes, low byte first
export const write_word = (bus: Bus, address: uint16, value: uint16): void => {
    bus.write_memory(address, to_uint8(value));
    bus.write_memory(to_uint16(address + 1), to_uint8(value >> 8));
};
