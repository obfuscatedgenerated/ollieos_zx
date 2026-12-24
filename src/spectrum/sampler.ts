import {CYCLES_PER_FRAME} from "./consts";

export const SAMPLE_RATE = 48_000;
const FRAMES_PER_SECOND = 50;
const CYCLES_PER_SAMPLE = CYCLES_PER_FRAME * FRAMES_PER_SECOND / SAMPLE_RATE;

export class Sampler {
    #samples: number[] = [];
    #total_level = 0;
    #total_cycles = 0;

    add(level: number, cycles: number) {
        while (cycles > 0) {
            const taken = Math.min(cycles, CYCLES_PER_SAMPLE - this.#total_cycles);
            this.#total_cycles += taken;
            cycles -= taken;

            this.#total_level += level * taken;

            if (this.#total_cycles >= CYCLES_PER_SAMPLE) {
                this.#samples.push(this.#total_level / this.#total_cycles);
                this.#total_level = 0;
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
