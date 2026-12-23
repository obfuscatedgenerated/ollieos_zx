import type { Program } from "ollieos/types";
import {ZXSpectrum} from "./spectrum/machine";
import {draw_screen, CANVAS_HEIGHT, CANVAS_WIDTH} from "./spectrum/screen";
import {KEY_MAP} from "./spectrum/key_map";
import {AudioOutput} from "./audio";

const ROM_PATH = "/usr/lib/zx/48.rom";

// 50 frames a second, in milliseconds
const FRAME_TIME = 1000 / 50;
const MAX_TIME_OWED = FRAME_TIME * 5;

export default {
    name: "zx",
    description: "ZX Spectrum emulator",
    usage_suffix: "[snapshot/tape]",
    arg_descriptions: {
        "snapshot/tape": "Optional .sna format snapshot or .tap format tape file to load on startup",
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

        const audio_out = new AudioOutput();

        const wind = await process.create_window();

        wind.title =  "ZX";
        wind.width = "960px";
        wind.height = "calc(720px + 2em)"; // TODO: height maybe shouldnt include titlebar...
        wind.center();

        const canvas = document.createElement("canvas");
        canvas.width = CANVAS_WIDTH;
        canvas.height = CANVAS_HEIGHT;
        canvas.style.width = "100%";
        canvas.style.height = "100%";
        canvas.style.objectFit = "contain";
        canvas.style.imageRendering = "pixelated";

        wind.dom.appendChild(canvas);

        document.addEventListener("keydown", (e: KeyboardEvent) => {
            audio_out.resume();

            const record = KEY_MAP[e.code];
            if (record) {
                e.preventDefault();
                record.forEach(key => machine.keyboard.press(...key));
            }
        });

        document.addEventListener("keyup", (e: KeyboardEvent) => {
            const record = KEY_MAP[e.code];
            if (record) {
                e.preventDefault();
                record.forEach(key => machine.keyboard.release(...key));
            }
        });

        window.addEventListener("blur", (e) => {
            machine.keyboard.release_all();
        });

        document.addEventListener("pointerdown", (e) => {
            audio_out.resume();
        });

        const context = canvas.getContext("2d");
        if (!context) {
            throw new Error("Failed to acquire context");
        }

        const image_data = context.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT);
        const pixels = new Uint32Array(image_data.data.buffer);

        let last_time = performance.now();
        let time_owed = 0;
        let animation_id = 0;

        const on_animation_frame = (time: number) => {
            // capped, so it doesn't race to catch up after the tab's been in the background
            time_owed = Math.min(time_owed + time - last_time, MAX_TIME_OWED);
            last_time = time;

            while (time_owed >= FRAME_TIME) {
                machine.run_frame();
                time_owed -= FRAME_TIME;

                const samples = machine.take_beeper_samples();
                if (samples.some((sample) => sample > 0)) {
                    audio_out.play(samples);
                }
            }

            const flash_swapped = (machine.frame_count & 16) !== 0;
            draw_screen(machine.screen_memory, pixels, machine.border, flash_swapped);
            context.putImageData(image_data, 0, 0);

            animation_id = requestAnimationFrame(on_animation_frame);
        };

        wind.show();
        animation_id = requestAnimationFrame(on_animation_frame);

        if (args.length > 0) {
            const program_path = args[0];
            if (!(await fs.exists(program_path))) {
                term.writeln(`File ${program_path} does not exist`);
                return 1;
            }

            let format = null;
            if (program_path.toLowerCase().endsWith(".sna")) {
                format = "sna";
            } else if (program_path.toLowerCase().endsWith(".tap")) {
                format = "tap";
            } else {
                term.writeln(`File ${program_path} is not a .sna or .tap file`);
                return 1;
            }

            const program = await fs.read_file(program_path, true) as Uint8Array;
            if (format === "sna") {
                machine.load_snapshot(program);
            } else if (format === "tap") {
                machine.insert_tape(program);
            }
        }

        await wind.wait_for_event("close");
        cancelAnimationFrame(animation_id);

        audio_out.close();

        return 0;
    }
} satisfies Program;
