// 50 frames a second, in milliseconds
const FRAME_TIME = 1000 / 50;
const MAX_TIME_OWED = FRAME_TIME * 5;

// calls on_frame 50 times a second and on_draw as often as the monitor refreshes, returning a function to stop
export const start_loop = (on_frame: () => void, on_draw: () => void) => {
    let last_time = performance.now();
    let time_owed = 0;
    let animation_id = 0;

    const on_animation_frame = (time: number) => {
        // capped, so it doesn't race to catch up after the tab's been in the background
        time_owed = Math.min(time_owed + time - last_time, MAX_TIME_OWED);
        last_time = time;

        while (time_owed >= FRAME_TIME) {
            on_frame();
            time_owed -= FRAME_TIME;
        }

        on_draw();

        animation_id = requestAnimationFrame(on_animation_frame);
    };

    animation_id = requestAnimationFrame(on_animation_frame);

    return (): void => {
        cancelAnimationFrame(animation_id);
    };
};
