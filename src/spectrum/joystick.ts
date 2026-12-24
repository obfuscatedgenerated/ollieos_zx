export class KempstonJoystick {
    #buttons = 0;

    press(bit: number) {
        this.#buttons |= 1 << bit;
    }

    release(bit: number) {
        this.#buttons &= ~(1 << bit);
    }

    release_all() {
        this.#buttons = 0;
    }

    read(): number {
        return this.#buttons;
    }
}
