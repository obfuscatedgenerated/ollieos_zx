import {Bus} from "../chips/z80";
import {to_uint8, uint16, uint8} from "../types";
import {SpectrumKeyboard} from "./keyboard";
import {KempstonJoystick} from "./joystick";
import {AYChip} from "../chips/ay";

export const ROM_SIZE = 0x4000;
export const RAM_SIZE = 0xC000;

// the ULA (keyboard, border, beeper and tape) only checks the lowest address bit
const is_ula_port = (address: uint16): boolean => (address & 1) === 0;

const is_kempston_port = (address: uint16): boolean => (address & 0x20) === 0;

const is_ay_select_port = (address: uint16): boolean => (address & 0xC002) === 0xC000;
const is_ay_data_port = (address: uint16): boolean => (address & 0xC002) === 0x8000;

export class SpectrumBus implements Bus {
    #memory = new Uint8Array(0x10000);

    readonly keyboard = new SpectrumKeyboard();
    readonly joystick = new KempstonJoystick();
    readonly ay = new AYChip(16);

    border = 7;
    speaker_on = false;

    constructor(rom: Uint8Array) {
        if (rom.length !== ROM_SIZE) {
            throw new Error(`ROM should be ${ROM_SIZE} bytes (got ${rom.length})`);
        }

        this.#memory.set(rom, 0x0000);
    }

    load_ram(ram: Uint8Array) {
        if (ram.length > RAM_SIZE) {
            throw new Error(`RAM should be at most ${RAM_SIZE} bytes (got ${ram.length})`);
        }

        this.#memory.set(ram, ROM_SIZE);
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

        if (is_kempston_port(address)) {
            return to_uint8(this.joystick.read());
        }

        if (is_ay_select_port(address)) {
            return to_uint8(this.ay.read());
        }

        return to_uint8(0xFF);
    }

    write_port(address: uint16, value: uint8): void {
        // devices only check a few address bits, so more than one can answer the same write
        if (is_ula_port(address)) {
            this.border = value & 7;
            this.speaker_on = (value & 0x10) !== 0;
        }

        if (is_ay_select_port(address)) {
            this.ay.select(value);
        }

        if (is_ay_data_port(address)) {
            this.ay.write(value);
        }
    }

    // live view of screen memory, 6144 bytes of pixels then 768 of colours
    get screen_memory(): Uint8Array {
        return this.#memory.subarray(0x4000, 0x5B00);
    }
}
