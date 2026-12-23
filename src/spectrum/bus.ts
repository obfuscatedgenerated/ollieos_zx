import {Bus} from "../z80";
import {to_uint8, uint16, uint8} from "../types";
import {SpectrumKeyboard} from "./keyboard";

const ROM_SIZE = 0x4000;

// the ULA (keyboard, border, beeper and tape) only checks the lowest address bit
const is_ula_port = (address: uint16): boolean => (address & 1) === 0;

export class SpectrumBus implements Bus {
    #memory = new Uint8Array(0x10000);

    readonly keyboard = new SpectrumKeyboard();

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

    #read_ula(address: uint16): uint8 {
        return to_uint8(this.keyboard.read(address) | 0xE0);
    }

    read_port(address: uint16): uint8 {
        if (is_ula_port(address)) {
            return this.#read_ula(address);
        }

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
