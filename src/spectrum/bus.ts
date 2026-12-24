import {Bus} from "../chips/z80";
import {to_uint8, uint16, uint8} from "../types";
import {SpectrumKeyboard} from "./keyboard";
import {KempstonJoystick} from "./joystick";
import {AYChip} from "../chips/ay";
import {Model} from "./models";

export const BANK_SIZE = 0x4000;
const BANK_COUNT = 8;

// the ULA (keyboard, border, beeper and tape) only checks the lowest address bit
const is_ula_port = (address: uint16): boolean => (address & 1) === 0;

const is_kempston_port = (address: uint16): boolean => (address & 0x20) === 0;

const is_ay_select_port = (address: uint16): boolean => (address & 0xC002) === 0xC000;
const is_ay_data_port = (address: uint16): boolean => (address & 0xC002) === 0x8000;

const is_paging_port = (address: uint16): boolean => (address & 0x8002) === 0;

export class SpectrumBus implements Bus {
    readonly #rom: Uint8Array;
    #ram = new Uint8Array(BANK_SIZE * BANK_COUNT);

    #bank = 0;
    #rom_index = 0;
    #screen_bank = 5;
    #paging_locked: boolean;

    readonly keyboard = new SpectrumKeyboard();
    readonly joystick = new KempstonJoystick();
    readonly ay = new AYChip(16);

    border = 7;
    speaker_on = false;

    constructor(model: Omit<Model, "rom_file">, rom: Uint8Array) {
        const expected_size = BANK_SIZE * model.rom_count;
        if (rom.length !== expected_size) {
            throw new Error(`ROM should be ${expected_size} bytes (got ${rom.length})`);
        }

        this.#rom = rom;
        this.#paging_locked = !model.has_paging;
    }

    load_bank(bank: number, bytes: Uint8Array) {
        if (!Number.isInteger(bank) || bank < 0 || bank >= BANK_COUNT) {
            throw new Error(`Invalid bank ${bank}`);
        }

        if (bytes.length > BANK_SIZE) {
            throw new Error(`Bank should be at most ${BANK_SIZE} bytes (got ${bytes.length})`);
        }

        this.#ram.set(bytes, bank * BANK_SIZE);
    }

    #get_bank(address: uint16): number {
        if (address < 0x8000) {
            return 5;
        }

        if (address < 0xC000) {
            return 2;
        }

        return this.#bank;
    }

    #get_ram_index(address: uint16): number {
        return this.#get_bank(address) * BANK_SIZE + address % BANK_SIZE;
    }

    read_memory(address: uint16): uint8 {
        if (address < BANK_SIZE) {
            // they are asking for rom
            return to_uint8(this.#rom[this.#rom_index * BANK_SIZE + address]);
        }

        return to_uint8(this.#ram[this.#get_ram_index(address)]);
    }

    write_memory(address: uint16, value: uint8): void {
        if (address < BANK_SIZE) {
            // drop writes to rom silently
            return;
        }

        this.#ram[this.#get_ram_index(address)] = value;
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

        // once locked, paging stays how it is until a reset
        if (is_paging_port(address) && !this.#paging_locked) {
            this.#bank = value & 7;
            this.#screen_bank = (value & 8) !== 0 ? 7 : 5;
            this.#rom_index = (value & 0x10) !== 0 ? 1 : 0;
            this.#paging_locked = (value & 0x20) !== 0;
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
        const start = this.#screen_bank * BANK_SIZE;
        return this.#ram.subarray(start, start + 0x1B00);
    }

    get has_48_basic() {
        return this.#rom_index === this.#rom.length / BANK_SIZE - 1;
    }
}
