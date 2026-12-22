import type { Program } from "ollieos/types";

export default {
    name: "zx",
    description: "ZX Spectrum emulator",
    usage_suffix: "",
    arg_descriptions: {},
    compat: "3.0.0",
    main: async (data) => {
        // extract from data to make code less verbose
        const { term } = data;

        term.writeln("Nothing to run yet");

        return 0;
    }
} satisfies Program;
