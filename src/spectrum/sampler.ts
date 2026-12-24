export const SAMPLE_RATE = 48_000;
const FRAMES_PER_SECOND = 50;

export class Sampler {
    #samples: number[] = [];
    #total_level = 0;
    #total_cycles = 0;

    readonly #cycles_per_sample: number;

    constructor(cycles_per_frame: number) {
        this.#cycles_per_sample = cycles_per_frame * FRAMES_PER_SECOND / SAMPLE_RATE;
    }

    add(level: number, cycles: number) {
        while (cycles > 0) {
            const taken = Math.min(cycles, this.#cycles_per_sample - this.#total_cycles);
            this.#total_cycles += taken;
            cycles -= taken;

            this.#total_level += level * taken;

            if (this.#total_cycles >= this.#cycles_per_sample) {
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
