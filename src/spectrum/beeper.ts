import {CYCLES_PER_FRAME} from "./consts";

export const SAMPLE_RATE = 48_000;
const FRAMES_PER_SECOND = 50;
const CYCLES_PER_SAMPLE = CYCLES_PER_FRAME * FRAMES_PER_SECOND / SAMPLE_RATE;

export class Beeper {
    #samples: number[] = [];
    #on_cycles = 0;
    #total_cycles = 0;

    add(speaker_on: boolean, cycles: number) {
        while (cycles > 0) {
            const taken = Math.min(cycles, CYCLES_PER_SAMPLE - this.#total_cycles);
            this.#total_cycles += taken;
            cycles -= taken;

            if (speaker_on) {
                this.#on_cycles += taken;
            }

            if (this.#total_cycles >= CYCLES_PER_SAMPLE) {
                this.#samples.push(this.#on_cycles / this.#total_cycles);
                this.#on_cycles = 0;
                this.#total_cycles = 0;
            }
        }
    }

    take_samples(): Float32Array<ArrayBuffer> {
        const samples = Float32Array.from(this.#samples);
        this.#samples = [];
        return samples;
    }
}
