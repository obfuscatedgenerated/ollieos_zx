import type { Program } from "ollieos/types";

import {create_state, step, type Bus} from "./z80";
import {to_uint8, uint16, uint8} from "./types";

// says Hi!
const TEST_PROGRAM = [0x21, 0x0D, 0x00, 0x7E, 0xB7, 0x28, 0x05, 0xD3, 0x01, 0x23, 0x18, 0xF7, 0x76, 0x48, 0x69, 0x21, 0x00];

export default {
    name: "zx",
    description: "ZX Spectrum emulator",
    usage_suffix: "",
    arg_descriptions: {},
    compat: "3.0.0",
    main: async (data) => {
        // extract from data to make code less verbose
        const { term } = data;

        // just a test of the z80 main table for now, not a zx spectrum emulator just yet (soon :tm:)
        const memory = new Uint8Array(0x10000);
        memory.set(TEST_PROGRAM, 0x0000);

        const bus: Bus = {
            read_memory(address: uint16): uint8 {
                return to_uint8(memory[address]);
            },
            write_memory(address: uint16, value: uint8): void {
                memory[address] = value;
            },
            read_port(address: uint16): uint8 {
                return to_uint8(0xFF);
            },
            write_port(address: uint16, value: uint8): void {
                if ((address & 0xFF) === 0x01) {
                    term.write(String.fromCharCode(value));
                }
            }
        };

        const state = create_state();
        while (!state.halted) {
            step(state, bus);
        }

        term.writeln("");

        return 0;
    }
} satisfies Program;
