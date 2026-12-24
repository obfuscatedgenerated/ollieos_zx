import {ZXSpectrum} from "../spectrum/machine";
import {JOYSTICK_MAP, KEY_MAP} from "../spectrum/key_map";
import {AudioOutput} from "./audio";

// sends the real keyboard to the machine's keyboard and joystick
export const attach_input = (machine: ZXSpectrum, audio_out: AudioOutput, show_status_message: (message: string) => void): void => {
    let joystick_mode = false;

    const release_all_keys = () => {
        machine.keyboard.release_all();
        machine.joystick.release_all();
    };

    // presses or releases whatever a real key is mapped to, returning whether it was mapped to anything
    const set_key = (code: string, pressed: boolean): boolean => {
        const button = JOYSTICK_MAP[code];
        if (joystick_mode && button !== undefined) {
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
        // browsers only allow sound after a key press or click
        audio_out.resume();

        if (e.code === "F2") {
            e.preventDefault();

            // holding it down would keep flipping it
            if (!e.repeat) {
                joystick_mode = !joystick_mode;

                // anything held during the switch would get stuck
                release_all_keys();

                show_status_message(`Joystick mode ${joystick_mode ? "enabled" : "disabled"}`);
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

    document.addEventListener("pointerdown", () => {
        audio_out.resume();
    });

    window.addEventListener("blur", release_all_keys);
};
