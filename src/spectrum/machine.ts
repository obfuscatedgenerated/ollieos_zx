import {create_state, interrupt, step} from "../chips/z80";
import {SpectrumBus} from "./bus";
import {load_sna} from "./snapshot";
import {CYCLES_PER_FRAME} from "./consts";
import {Beeper} from "./beeper";
import {Tape} from "./tape";
import {load_next_block, LOAD_ROUTINE, type_load_command} from "./tape_loader";

// how long the interrupt signal stays on at the start of a frame
const INTERRUPT_CYCLES = 32;

export class ZXSpectrum {
    readonly #state = create_state();
    readonly #bus: SpectrumBus;
    readonly #beeper = new Beeper();

    #tape: Tape | null = null;
    #tape_inserted_at = 0;

    #extra_cycles = 0;
    #frame_count = 0;

    constructor(rom: Uint8Array) {
        this.#bus = new SpectrumBus(rom);
    }

    run_frame() {
        if (this.#tape) {
            type_load_command(this.#bus.keyboard, this.#frame_count - this.#tape_inserted_at);
        }

        let cycles = this.#extra_cycles;

        while (cycles < CYCLES_PER_FRAME) {
            let taken = 0;

            if (cycles < INTERRUPT_CYCLES) {
                taken += interrupt(this.#state, this.#bus);
            }

            if (this.#state.pc === LOAD_ROUTINE && this.#tape?.has_more()) {
                load_next_block(this.#state, this.#bus, this.#tape);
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

    insert_tape(blocks: Uint8Array[]) {
        this.#tape = new Tape(blocks);
        this.#tape_inserted_at = this.#frame_count;
    }

    take_beeper_samples(): Float32Array<ArrayBuffer> {
        return this.#beeper.take_samples();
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

    get joystick() {
        return this.#bus.joystick;
    }

    get border() {
        return this.#bus.border;
    }
}
