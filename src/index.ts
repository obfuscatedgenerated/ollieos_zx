import type { Program } from "ollieos/types";
import {ZXSpectrum} from "./spectrum/machine";

const ROM_PATH = "/usr/lib/zx/48.rom";

export default {
    name: "zx",
    description: "ZX Spectrum emulator",
    usage_suffix: "",
    arg_descriptions: {},
    compat: "3.0.0",
    main: async (data) => {
        // extract from data to make code less verbose
        const { kernel, term } = data;

        const fs = kernel.get_fs();

        if (!(await fs.exists(ROM_PATH))) {
            term.writeln("Missing ROM! Please reinstall the package.");
            return 1;
        }

        const rom = await fs.read_file(ROM_PATH, true) as Uint8Array;
        const machine = new ZXSpectrum(rom);

        for (let i = 0; i < 200; i++) {
            machine.run_frame();
        }

        const PIXEL_BYTES = 6144;

        let drawn_bytes = 0;
        for (const value of machine.screen_memory.subarray(0, PIXEL_BYTES)) {
            if (value !== 0) {
                drawn_bytes++;
            }
        }

        term.writeln(`${drawn_bytes} screen bytes drawn`);

        return 0;
    }
} satisfies Program;
