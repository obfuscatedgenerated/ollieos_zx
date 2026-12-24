import type { Program } from "ollieos/types";
import {ZXSpectrum} from "../spectrum/machine";
import {SAMPLE_RATE} from "../spectrum/sampler";
import {AudioOutput} from "./audio";
import {create_display} from "./display";
import {get_loader} from "./loaders";
import {attach_input} from "./input";
import {start_loop} from "./loop";
import {create_status_messages} from "./status";
import {MODELS} from "../spectrum/models";

const DATA_PATH = "/usr/lib/zx/";

export default {
    name: "zx",
    description: "ZX Spectrum emulator",
    usage_suffix: "<48|128> [snapshot/tape]",
    arg_descriptions: {
        "48|128": "Which ZX Spectrum model to emulate, e.g. zx 48 to emulate the 48k model",
        "snapshot/tape": "Optional .sna format snapshot or .tap/.tzx format tape file to load on startup",
    },
    compat: "3.0.0",
    needs_dom: true,
    main: async (data) => {
        // extract from data to make code less verbose
        const { kernel, term, process, args } = data;

        const fs = kernel.get_fs();

        if (args.length === 0) {
            term.writeln("Specify a model, e.g. zx 48");
            return 1;
        }

        const model = MODELS[args[0]];
        if (!model) {
            term.writeln(`Invalid model ${args[0]}. Pass either 48 or 128.`);
            return 1;
        }

        const rom_path = fs.join(DATA_PATH, model.rom_file);
        if (!(await fs.exists(rom_path))) {
            term.writeln("Missing ROM! Please reinstall the package.");
            return 1;
        }

        const rom_data = await fs.read_file(rom_path, true) as Uint8Array;
        const machine = new ZXSpectrum(model, rom_data);

        let title: string | null = null;
        if (args.length > 1) {
            const path = args[1];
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
                audio_out.play(machine.take_samples());
            },
            () => draw(machine),
        );

        await wind.wait_for_event("close");

        stop_loop();
        audio_out.close();

        return 0;
    }
} satisfies Program;
