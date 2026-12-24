export type SpectrumKey = readonly [row: number, bit: number];

const CAPS_SHIFT: SpectrumKey = [0, 0];
const SYMBOL_SHIFT: SpectrumKey = [7, 1];

// real keys (by event.code) to the spectrum keys they press
export const KEY_MAP: Record<string, readonly SpectrumKey[]> = {
    ShiftLeft: [CAPS_SHIFT],
    KeyZ: [[0, 1]],
    KeyX: [[0, 2]],
    KeyC: [[0, 3]],
    KeyV: [[0, 4]],

    KeyA: [[1, 0]],
    KeyS: [[1, 1]],
    KeyD: [[1, 2]],
    KeyF: [[1, 3]],
    KeyG: [[1, 4]],

    KeyQ: [[2, 0]],
    KeyW: [[2, 1]],
    KeyE: [[2, 2]],
    KeyR: [[2, 3]],
    KeyT: [[2, 4]],

    Digit1: [[3, 0]],
    Digit2: [[3, 1]],
    Digit3: [[3, 2]],
    Digit4: [[3, 3]],
    Digit5: [[3, 4]],

    Digit0: [[4, 0]],
    Digit9: [[4, 1]],
    Digit8: [[4, 2]],
    Digit7: [[4, 3]],
    Digit6: [[4, 4]],

    KeyP: [[5, 0]],
    KeyO: [[5, 1]],
    KeyI: [[5, 2]],
    KeyU: [[5, 3]],
    KeyY: [[5, 4]],

    Enter: [[6, 0]],
    KeyL: [[6, 1]],
    KeyK: [[6, 2]],
    KeyJ: [[6, 3]],
    KeyH: [[6, 4]],

    Space: [[7, 0]],
    ShiftRight: [SYMBOL_SHIFT],
    ControlLeft: [SYMBOL_SHIFT],
    ControlRight: [SYMBOL_SHIFT],
    KeyM: [[7, 2]],
    KeyN: [[7, 3]],
    KeyB: [[7, 4]],

    // keys the spectrum doesn't have, which press two of its keys at once
    Backspace: [CAPS_SHIFT, [4, 0]], // delete
    Escape: [CAPS_SHIFT, [7, 0]], // break
    CapsLock: [CAPS_SHIFT, [3, 1]],
    ArrowLeft: [CAPS_SHIFT, [3, 4]],
    ArrowDown: [CAPS_SHIFT, [4, 4]],
    ArrowUp: [CAPS_SHIFT, [4, 3]],
    ArrowRight: [CAPS_SHIFT, [4, 2]],
    Comma: [SYMBOL_SHIFT, [7, 3]],
    Period: [SYMBOL_SHIFT, [7, 2]],
    Quote: [SYMBOL_SHIFT, [5, 0]], // double quote
    Semicolon: [SYMBOL_SHIFT, [5, 1]],
    Minus: [SYMBOL_SHIFT, [6, 3]],
    Equal: [SYMBOL_SHIFT, [6, 1]],
    Slash: [SYMBOL_SHIFT, [0, 4]],
};

// real keys (by event.code) to kempston joystick bits
export const JOYSTICK_MAP: Record<string, number | undefined> = {
    ArrowRight: 0,
    ArrowLeft: 1,
    ArrowDown: 2,
    ArrowUp: 3,
    Tab: 4, // fire
    Space: 4, // fire
};
