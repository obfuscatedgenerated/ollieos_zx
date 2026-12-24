import {create_state, interrupt, step} from "../chips/z80";
import {SpectrumBus} from "./bus";
import {load_sna} from "./snapshot";
import {Sampler} from "./sampler";
import {Tape} from "./tape";
import {load_next_block, LOAD_ROUTINE, type_load_command} from "./tape_loader";
import {Model} from "./models";

// how long the interrupt signal stays on at the start of a frame
const INTERRUPT_CYCLES = 32;

const BEEPER_VOLUME = 0.25;
const AY_VOLUME = 0.75;

export class ZXSpectrum {
    readonly #model: Omit<Model, "rom_file">;

    readonly #state = create_state();
    readonly #bus: SpectrumBus;
    readonly sampler: Sampler;

    #tape: Tape | null = null;
    #tape_inserted_at = 0;

    #extra_cycles = 0;
    #frame_count = 0;

    constructor(model: Omit<Model, "rom_file">, rom_data: Uint8Array) {
        this.#model = model;
        this.#bus = new SpectrumBus(model, rom_data);
        this.sampler = new Sampler(model.cycles_per_frame);
    }

    run_frame() {
        if (this.#tape) {
            type_load_command(this.#bus.keyboard, this.#frame_count - this.#tape_inserted_at);
        }

        let cycles = this.#extra_cycles;

        while (cycles < this.#model.cycles_per_frame) {
            let cycles_taken = 0;

            if (cycles < INTERRUPT_CYCLES) {
                cycles_taken += interrupt(this.#state, this.#bus);
            }

            if (this.#bus.has_48_basic && this.#state.pc === LOAD_ROUTINE && this.#tape?.has_more()) {
                load_next_block(this.#state, this.#bus, this.#tape);
            }

            cycles_taken += step(this.#state, this.#bus);
            cycles += cycles_taken;

            this.#handle_audio(cycles_taken);
        }

        this.#extra_cycles = cycles - this.#model.cycles_per_frame;
        this.#frame_count++;
    }

    #handle_audio(cycles_taken: number) {
        this.#bus.ay.run(cycles_taken);

        const beeper_contrib = this.#bus.speaker_on ? BEEPER_VOLUME : 0;
        const ay_contrib = this.#bus.ay.get_level() * AY_VOLUME;

        const level = beeper_contrib + ay_contrib;
        this.sampler.add(level, cycles_taken);
    }

    load_snapshot(file: Uint8Array) {
        load_sna(file, this.#state, this.#bus);
        this.#extra_cycles = 0;
    }

    insert_tape(blocks: Uint8Array[]) {
        this.#tape = new Tape(blocks);
        this.#tape_inserted_at = this.#frame_count;
    }

    take_samples(): Float32Array<ArrayBuffer> {
        return this.sampler.take_samples();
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

    get ay() {
        return this.#bus.ay;
    }

    get border() {
        return this.#bus.border;
    }
}
