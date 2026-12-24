export interface Model {
    // filename only, resolved from pkg dir
    rom_file: string;
    // how many 16K roms the machine has, all in the one file
    rom_count: number;
    // whether games can swap memory banks and roms
    has_paging: boolean;
    // cycles per line * lines
    cycles_per_frame: number;
    // what to press to load a tape once it's started up
    load_keys: string[];
}

export const MODELS: Record<string, Model | undefined> = {
    "48": {
        rom_file: "48.rom",
        rom_count: 1,
        has_paging: false,
        cycles_per_frame: 224 * 312,
        // J types the whole LOAD keyword
        load_keys: ["KeyJ", "Quote", "Quote", "Enter"],
    },
    "128": {
        rom_file: "128.rom",
        rom_count: 2,
        has_paging: true,
        cycles_per_frame: 228 * 311,
        // the menu starts on Tape Loader
        load_keys: ["Enter"],
    },
};
