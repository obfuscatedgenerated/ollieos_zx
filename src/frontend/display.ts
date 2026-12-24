import {ZXSpectrum} from "../spectrum/machine";
import {CANVAS_HEIGHT, CANVAS_WIDTH, draw_screen} from "../spectrum/screen";

// adds a canvas that fills the parent, and returns a function to draw the machine's screen on it
export const create_display = (parent: Node) => {
    const canvas = document.createElement("canvas");
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.objectFit = "contain";
    canvas.style.imageRendering = "pixelated";

    parent.appendChild(canvas);

    const context = canvas.getContext("2d");
    if (!context) {
        throw new Error("Failed to acquire context");
    }

    // both share the same memory, so drawing to pixels changes image_data
    const image_data = context.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT);
    const pixels = new Uint32Array(image_data.data.buffer);

    return (machine: ZXSpectrum): void => {
        const flash_swapped = (machine.frame_count & 16) !== 0;
        draw_screen(machine.screen_memory, pixels, machine.border, flash_swapped);
        context.putImageData(image_data, 0, 0);
    };
};
