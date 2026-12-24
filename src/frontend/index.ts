import type { Program } from "ollieos/types";
import {ZXSpectrum} from "../spectrum/machine";
import {SAMPLE_RATE} from "../spectrum/beeper";
import {AudioOutput} from "./audio";
import {create_display} from "./display";
import {get_loader} from "./loaders";
import {attach_input} from "./input";
import {start_loop} from "./loop";
import {create_status_messages} from "./status";

const ROM_PATH = "/usr/lib/zx/48.rom";

export default {
    name: "zx",
    description: "ZX Spectrum emulator",
    usage_suffix: "[snapshot/tape]",
    arg_descriptions: {
        "snapshot/tape": "Optional .sna format snapshot or .tap/.tzx format tape file to load on startup",
    },
    compat: "3.0.0",
    needs_dom: true,
    main: async (data) => {
        // extract from data to make code less verbose
        const { kernel, term, process, args } = data;

        const fs = kernel.get_fs();

        if (!(await fs.exists(ROM_PATH))) {
            term.writeln("Missing ROM! Please reinstall the package.");
            return 1;
        }

        const rom = await fs.read_file(ROM_PATH, true) as Uint8Array;
        const machine = new ZXSpectrum(rom);

        let title: string | null = null;
        if (args.length > 0) {
            const path = args[0];
            if (!(await fs.exists(path))) {
                term.writeln(`File ${path} does not exist`);
                return 1;
            }

            const load = get_loader(path);
            if (!load) {
                term.writeln(`File ${path} is not a .sna, .tap, or .tzx file`);
                return 1;
            }

            const loaded = load(machine, await fs.read_file(path, true) as Uint8Array);
            title = loaded.title;

            if (loaded.warning) {
                term.writeln(`Warning: ${loaded.warning}`);
            }
        }

        const wind = await process.create_window();

        wind.title = title ? `ZX - ${title}` : "ZX";
        wind.width = "960px";
        wind.height = "calc(720px + 2em)"; // TODO: height maybe shouldnt include titlebar...
        wind.center();

        const audio_out = new AudioOutput(SAMPLE_RATE);
        const draw = create_display(wind.dom);
        const show_status_message = create_status_messages(wind.dom);
        attach_input(machine, audio_out, show_status_message);

        wind.show();

        const stop_loop = start_loop(
            () => {
                machine.run_frame();
                audio_out.play(machine.take_beeper_samples());
            },
            () => draw(machine),
        );

        await wind.wait_for_event("close");

        stop_loop();
        audio_out.close();

        return 0;
    }
} satisfies Program;
