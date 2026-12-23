import {SAMPLE_RATE} from "./spectrum/beeper";

export class AudioOutput {
    #context = new AudioContext({sampleRate: SAMPLE_RATE});
    #volume = this.#context.createGain();
    #next_time = 0;

    constructor() {
        this.#volume.connect(this.#context.destination);
        this.#volume.gain.value = 0.1;
    }

    play(samples: Float32Array<ArrayBuffer>) {
        if (this.#context.state !== "running") {
            return;
        }

        const now = this.#context.currentTime;
        if (this.#next_time < now) {
            // falling behind
            this.#next_time = now + 0.05;
        } else if (this.#next_time > now + 0.15) {
            // too much queued, drop this batch
            return;
        }

        const buffer = this.#context.createBuffer(1, samples.length, SAMPLE_RATE);
        buffer.copyToChannel(samples, 0, 0);

        const source = this.#context.createBufferSource();
        source.buffer = buffer;
        source.connect(this.#volume);
        source.start(this.#next_time);

        this.#next_time += buffer.duration;
    }

    resume() {
        this.#context.resume();
    }

    close() {
        this.#context.close();
    }
}