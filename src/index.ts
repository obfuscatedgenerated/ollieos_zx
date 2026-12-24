import type { Program } from "ollieos/types";
import {ZXSpectrum} from "./spectrum/machine";
import {draw_screen, CANVAS_HEIGHT, CANVAS_WIDTH} from "./spectrum/screen";
import {JOYSTICK_MAP, KEY_MAP} from "./spectrum/key_map";
import {AudioOutput} from "./audio";
import {parse_tap, parse_tzx} from "./spectrum/tape_formats";

const ROM_PATH = "/usr/lib/zx/48.rom";

// 50 frames a second, in milliseconds
const FRAME_TIME = 1000 / 50;
const MAX_TIME_OWED = FRAME_TIME * 5;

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

        const audio_out = new AudioOutput();

        const settings = {
            joystick_mode: false as boolean,
        };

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

        const status_messages = document.createElement("div");
        status_messages.style.position = "absolute";
        status_messages.style.top = "0";
        status_messages.style.left = "0";
        status_messages.style.display = "flex";
        status_messages.style.flexDirection = "column";
        status_messages.style.justifyContent = "flex-start";
        status_messages.style.alignItems = "flex-start";
        status_messages.style.gap = "0.5em";
        status_messages.style.pointerEvents = "none";
        status_messages.style.color = "yellow";
        status_messages.style.padding = "1em";
        status_messages.style.fontFamily = "monospace";
        status_messages.style.fontSize = "1em";
        status_messages.style.textShadow = "0 0 5px rgba(0, 0, 0, 0.5)";

        wind.dom.appendChild(status_messages);

        const show_status_message = (message: string) => {
            const msg = document.createElement("span");
            msg.textContent = message;
            msg.style.transition = "opacity 2s";
            msg.style.opacity = "1";

            status_messages.appendChild(msg);

            setTimeout(() => {
                msg.style.opacity = "0";
                setTimeout(() => {
                    status_messages.removeChild(msg);
                }, 2000);
            }, 500);
        };

        const release_all_keys = () => {
            machine.keyboard.release_all();
            machine.joystick.release_all();
        };

        // presses or releases whatever a real key is mapped to, returning whether it was mapped to anything
        const set_key = (code: string, pressed: boolean): boolean => {
            const button = JOYSTICK_MAP[code];
            if (settings.joystick_mode && button !== undefined) {
                if (pressed) {
                    machine.joystick.press(button);
                } else {
                    machine.joystick.release(button);
                }

                return true;
            }

            const keys = KEY_MAP[code];
            if (!keys) {
                return false;
            }

            for (const key of keys) {
                if (pressed) {
                    machine.keyboard.press(...key);
                } else {
                    machine.keyboard.release(...key);
                }
            }

            return true;
        };

        document.addEventListener("keydown", (e: KeyboardEvent) => {
            audio_out.resume();

            if (e.code === "F2") {
                e.preventDefault();

                // holding it down would keep flipping it
                if (!e.repeat) {
                    settings.joystick_mode = !settings.joystick_mode;

                    // anything held during the switch would get stuck
                    release_all_keys();

                    show_status_message(`Joystick mode ${settings.joystick_mode ? "enabled" : "disabled"}`);
                }

                return;
            }

            if (set_key(e.code, true)) {
                e.preventDefault();
            }
        });

        document.addEventListener("keyup", (e: KeyboardEvent) => {
            if (set_key(e.code, false)) {
                e.preventDefault();
            }
        });

        window.addEventListener("blur", release_all_keys);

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
            } else if (program_path.toLowerCase().endsWith(".tzx")) {
                format = "tzx";
            } else {
                term.writeln(`File ${program_path} is not a .sna, .tap, or .tzx file`);
                return 1;
            }

            const program = await fs.read_file(program_path, true) as Uint8Array;
            if (format === "sna") {
                machine.load_snapshot(program);
            } else if (format === "tap") {
                const {blocks, header_name} = parse_tap(program);

                machine.insert_tape(blocks);
                wind.title = header_name ? `ZX - ${header_name}` : "ZX";
            } else if (format === "tzx") {
                const {blocks, uses_custom_loader, archive_info, header_name} = parse_tzx(program);
                if (uses_custom_loader) {
                    term.writeln(`Warning: file ${program_path} may use a custom loader (name: ${archive_info.loader || "unknown"}), which is not supported. Attempting load anyway.`);
                }

                machine.insert_tape(blocks);

                const title = archive_info.title || header_name;
                if (title) {
                    wind.title = `ZX - ${title}`;

                    if (archive_info.publisher) {
                        wind.title += ` (${archive_info.publisher}`;

                        if (archive_info.year) {
                            wind.title += `, ${archive_info.year})`;
                        } else {
                            wind.title += ")";
                        }
                    }
                }
            }
        }

        await wind.wait_for_event("close");
        cancelAnimationFrame(animation_id);

        audio_out.close();

        return 0;
    }
} satisfies Program;
