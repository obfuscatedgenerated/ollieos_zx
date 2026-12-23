export const HEIGHT = 192;
export const WIDTH = 256;

const SQUARES_PER_ROW = WIDTH / 8;

const BORDER_X = 32;
const BORDER_Y = 24;

export const CANVAS_WIDTH = WIDTH + BORDER_X * 2;
export const CANVAS_HEIGHT = HEIGHT + BORDER_Y * 2;

// the colours come straight after the pixels, which are 8 to a byte
const COLOURS_START = (WIDTH * HEIGHT) / 8;

// 0xAABBGGRR, backwards because the lowest byte is stored first
// normal colours, then the same 8 bright
const PALETTE = [
    0xFF000000, // black
    0xFFD70000, // blue
    0xFF0000D7, // red
    0xFFD700D7, // magenta
    0xFF00D700, // green
    0xFFD7D700, // cyan
    0xFF00D7D7, // yellow
    0xFFD7D7D7, // white

    0xFF000000, // bright black (same as normal)
    0xFFFF0000, // bright blue
    0xFF0000FF, // bright red
    0xFFFF00FF, // bright magenta
    0xFF00FF00, // bright green
    0xFFFFFF00, // bright cyan
    0xFF00FFFF, // bright yellow
    0xFFFFFFFF, // bright white
];

export const draw_screen = (screen_memory: Uint8Array, pixels: Uint32Array, border: number, flash_swapped = false) => {
    pixels.fill(PALETTE[border]);

    for (let y = 0; y < HEIGHT; y++) {
        // offset of the row start in screen mem
        const row_start = ((y & 0xC0) << 5) | ((y & 0x07) << 8) | ((y & 0x38) << 2);

        for (let x = 0; x < WIDTH; x++) {
            // each byte holds 8 pixels, leftmost in the top bit
            const byte = screen_memory[row_start + (x >> 3)];
            const pixel_on = (byte & (0x80 >> (x & 7))) !== 0;

            const colour = screen_memory[COLOURS_START + (y >> 3) * SQUARES_PER_ROW + (x >> 3)];
            const ink = colour & 7;
            const paper = (colour >> 3) & 7;
            const bright = colour & 0x40;
            const flash = colour & 0x80;

            const swapped = flash !== 0 && flash_swapped;
            const colour_index = pixel_on !== swapped ? ink : paper;

            const palette_index = colour_index + (bright ? 8 : 0);
            pixels[(y + BORDER_Y) * CANVAS_WIDTH + (x + BORDER_X)] = PALETTE[palette_index];
        }
    }
};
