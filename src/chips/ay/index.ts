enum RegisterGroup {
    // 2 per channel, low byte then high
    TONE_PERIOD = 0,
    NOISE_PERIOD = 6,
    // turns tone and noise off per channel
    MIXER = 7,
    // 1 per channel
    VOLUME = 8,
    // low byte then high
    ENVELOPE_PERIOD = 11,
    ENVELOPE_SHAPE = 13,
}

// the bits each register actually has, games read them back to check there's a chip here
const REGISTER_MASKS = [
    0xFF, 0x0F, // channel A pitch, low byte then top 4 bits
    0xFF, 0x0F, // channel B pitch
    0xFF, 0x0F, // channel C pitch
    0x1F, // noise pitch
    0xFF, // mixer
    0x1F, 0x1F, 0x1F, // volumes for A, B and C, bit 4 means use the envelope
    0xFF, 0xFF, // envelope speed, low byte then high
    0x0F, // envelope shape
    0xFF, 0xFF, // io ports, not used for sound
];

// the 16 volume levels, which aren't evenly spaced
const VOLUMES = [
    0, 0.0137, 0.0205, 0.0291, 0.0423, 0.0618, 0.0847, 0.1369,
    0.1691, 0.2647, 0.3527, 0.4499, 0.5704, 0.6873, 0.8482, 1,
];

interface AYTone {
    counter: number;
    outputting: boolean;
}

export class AYChip {
    readonly #registers = new Uint8Array(16);
    #selected_reg = 0;

    #cycles = 0;
    readonly #cycles_per_tick: number;

    readonly #channels: [AYTone, AYTone, AYTone] = [
        {counter: 0, outputting: false},
        {counter: 0, outputting: false},
        {counter: 0, outputting: false},
    ];

    readonly #noise = {
        counter: 0,
        // 17 random bits, the lowest is the output, and it'd be stuck if it was ever 0
        shift_register: 1,
    };

    readonly #envelope = {
        counter: 0,
        // steps since it was last restarted
        position: 0,
    };

    #slow_tick = false;

    constructor(cycles_per_tick: number) {
        this.#cycles_per_tick = cycles_per_tick;
    }

    select(value: number) {
        this.#selected_reg = value & 0x0F;
    }

    write(value: number) {
        // writing the shape restarts the envelope
        if (this.#selected_reg === RegisterGroup.ENVELOPE_SHAPE) {
            this.#envelope.counter = 0;
            this.#envelope.position = 0;
        }

        this.#registers[this.#selected_reg] = value & REGISTER_MASKS[this.#selected_reg];
    }

    read(): number {
        return this.#registers[this.#selected_reg];
    }

    #tick() {
        for (let channel_idx = 0; channel_idx < this.#channels.length; channel_idx++) {
            const channel = this.#channels[channel_idx];

            let period = this.#registers[RegisterGroup.TONE_PERIOD + channel_idx * 2] | (this.#registers[RegisterGroup.TONE_PERIOD + channel_idx * 2 + 1] << 8);
            if (period === 0) {
                period = 1;
            }

            const new_count = ++channel.counter;

            if (new_count >= period) {
                channel.counter = 0;
                channel.outputting = !channel.outputting;
            }
        }

        this.#slow_tick = !this.#slow_tick;

        // noise and envelopes run every other tick
        if (!this.#slow_tick) {
            return;
        }

        const noise_period = this.#registers[RegisterGroup.NOISE_PERIOD] || 1;
        const new_noise_count = ++this.#noise.counter;

        if (new_noise_count >= noise_period) {
            this.#noise.counter = 0;

            const sr = this.#noise.shift_register;
            const bit = (sr ^ (sr >> 3)) &1;
            this.#noise.shift_register = (sr >> 1) | (bit << 16);
        }

        const envelope_low = this.#registers[RegisterGroup.ENVELOPE_PERIOD];
        const envelope_high = this.#registers[RegisterGroup.ENVELOPE_PERIOD + 1];
        const envelope_period = (envelope_low | (envelope_high << 8)) || 1;

        const new_env_count = ++this.#envelope.counter;

        if (new_env_count >= envelope_period) {
            this.#envelope.counter = 0;
            this.#envelope.position++;
        }
    }

    run(cycles: number) {
        this.#cycles += cycles;

        while (this.#cycles >= this.#cycles_per_tick) {
            this.#cycles -= this.#cycles_per_tick;
            this.#tick();
        }
    }

    get_envelope_level(): number {
        const shape = this.#registers[RegisterGroup.ENVELOPE_SHAPE];
        const position = this.#envelope.position;

        const continues = (shape & 8) !== 0;
        const attack = (shape & 4) !== 0;
        const alternate = (shape & 2) !== 0;
        const hold = (shape & 1) !== 0;

        // each cycle is 16 steps
        const step = position & 15;
        const cycle = position >> 4;

        if (cycle > 0) {
            if (!continues) {
                return 0;
            }

            if (hold) {
                return attack !== alternate ? 15 : 0;
            }
        }

        // alternating swaps direction on every odd cycle
        const swapped = alternate && (cycle & 1) === 1;
        const rising = attack !== swapped;

        return rising ? step : 15 - step;
    }

    get_level(): number {
        let sum = 0;

        const envelope_level = this.get_envelope_level();

        for (let channel_idx = 0; channel_idx < this.#channels.length; channel_idx++) {
            // disabling a channel holds it at 1

            const tone_disabled = (this.#registers[RegisterGroup.MIXER] & (1 << channel_idx)) !== 0;
            const tone_on = tone_disabled || this.#channels[channel_idx].outputting;

            const noise_disabled = (this.#registers[RegisterGroup.MIXER] & (1 << (channel_idx + 3))) !== 0;
            const noise_on = noise_disabled || (this.#noise.shift_register & 1) !== 0;

            if (!tone_on || !noise_on) {
                continue;
            }

            // bit 4 means use the envelope instead of the fixed volume
            const volume = this.#registers[RegisterGroup.VOLUME + channel_idx];
            const uses_envelope = (volume & 0x10) !== 0;

            sum += VOLUMES[uses_envelope ? envelope_level : volume & 0x0F];
        }

        return sum / this.#channels.length;
    }
}
