import {Bus} from "../z80";
import {to_uint8, uint16, uint8} from "../types";

const ROM_SIZE = 0x4000;

export class SpectrumBus implements Bus {
    #memory = new Uint8Array(0x10000);

    constructor(rom: Uint8Array) {
        if (rom.length !== ROM_SIZE) {
            throw new Error(`ROM should be ${ROM_SIZE} bytes (got ${rom.length})`);
        }

        this.#memory.set(rom, 0x0000);
    }

    read_memory(address: uint16): uint8 {
        return to_uint8(this.#memory[address]);
    }

    write_memory(address: uint16, value: uint8): void {
        if (address < ROM_SIZE) {
            // drop writes to rom silently
            return;
        }

        this.#memory[address] = value;
    }

    read_port(address: uint16): uint8 {
        return to_uint8(0xFF);
    }

    write_port(address: uint16, value: uint8): void {
        //if ((address & 0xFF) === 0x01) {
        //    term.write(String.fromCharCode(value));
        //}
    }

    // live view of screen memory, 6144 bytes of pixels then 768 of colours
    get screen_memory(): Uint8Array {
        return this.#memory.subarray(0x4000, 0x5B00);
    }
}
