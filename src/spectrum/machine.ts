import {create_state, interrupt, step} from "../z80";
import {SpectrumBus} from "./bus";
import {load_sna} from "./snapshot";
import {CYCLES_PER_FRAME} from "./consts";
import {Beeper} from "./beeper";

// how long the interrupt signal stays on at the start of a frame
const INTERRUPT_CYCLES = 32;

export class ZXSpectrum {
    readonly #state = create_state();
    readonly #bus: SpectrumBus;
    readonly #beeper = new Beeper();

    #extra_cycles = 0;
    #frame_count = 0;

    constructor(rom: Uint8Array) {
        this.#bus = new SpectrumBus(rom);
    }

    run_frame() {
        let cycles = this.#extra_cycles;

        while (cycles < CYCLES_PER_FRAME) {
            let taken = 0;

            if (cycles < INTERRUPT_CYCLES) {
                taken += interrupt(this.#state, this.#bus);
            }

            taken += step(this.#state, this.#bus);
            cycles += taken;

            this.#beeper.add(this.#bus.speaker_on, taken);
        }

        this.#extra_cycles = cycles - CYCLES_PER_FRAME;
        this.#frame_count++;
    }

    load_snapshot(file: Uint8Array) {
        load_sna(file, this.#state, this.#bus);
        this.#extra_cycles = 0;
    }

    get screen_memory(): Uint8Array {
        return this.#bus.screen_memory;
    }

    get frame_count() {
        return this.#frame_count;
    }

    get keyboard() {
        return this.#bus.keyboard;
    }

    get border() {
        return this.#bus.border;
    }

    take_beeper_samples(): Float32Array<ArrayBuffer> {
        return this.#beeper.take_samples();
    }
}
