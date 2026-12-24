// splits a .tap file into its blocks, without the 2 byte length in front of each
export const parse_tap = (file: Uint8Array): Uint8Array[] => {
    const blocks: Uint8Array[] = [];

    let offset = 0;
    while (offset < file.length) {
        const length = file[offset] | (file[offset + 1] << 8);
        const start = offset + 2;

        if (start + length > file.length) {
            throw new Error("Tape file is cut off partway through a block");
        }

        blocks.push(file.subarray(start, start + length));
        offset = start + length;
    }

    return blocks;
};


enum TZXBlock {
    // data with the rom's normal timings, the same as a .tap block
    STANDARD_DATA = 0x10,

    // signals for custom loaders
    TURBO_DATA = 0x11,
    PURE_TONE = 0x12,
    PULSES = 0x13,
    PURE_DATA = 0x14,
    DIRECT_RECORDING = 0x15,
    CSW_RECORDING = 0x18,
    GENERALISED_DATA = 0x19,

    // tape control
    PAUSE = 0x20,
    GROUP_START = 0x21,
    GROUP_END = 0x22,
    JUMP = 0x23,
    LOOP_START = 0x24,
    LOOP_END = 0x25,
    CALL = 0x26,
    RETURN = 0x27,
    SELECT = 0x28,
    STOP_IF_48K = 0x2A,
    SET_SIGNAL_LEVEL = 0x2B,

    // information
    TEXT = 0x30,
    MESSAGE = 0x31,
    ARCHIVE_INFO = 0x32,
    HARDWARE = 0x33,
    EMULATION_INFO = 0x34,
    CUSTOM_INFO = 0x35,

    // marks where two files were joined together
    GLUE = 0x5A,
}

// blocks that only custom loaders can read, so we skip
const CUSTOM_LOADER_BLOCKS = new Set<number>([
    TZXBlock.TURBO_DATA,
    TZXBlock.PURE_TONE,
    TZXBlock.PULSES,
    TZXBlock.PURE_DATA,
    TZXBlock.DIRECT_RECORDING,
    TZXBlock.CSW_RECORDING,
    TZXBlock.GENERALISED_DATA,
]);

export const parse_tzx = (file: Uint8Array): {blocks: Uint8Array[], uses_custom_loader: boolean} => {
    // magic string ZXTape!
    if (file.length < 10 || String.fromCharCode(...file.subarray(0, 7)) !== "ZXTape!") {
        throw new Error("Not a valid TZX file");
    }

    const byte_at = (offset: number): number => {
        if (offset >= file.length) {
            throw new Error("TZX file is cut off partway through a block");
        }
        return file[offset];
    };

    const word_at = (offset: number): number => byte_at(offset) | (byte_at(offset + 1) << 8);
    const triple_at = (offset: number): number => byte_at(offset) | (byte_at(offset + 1) << 8) | (byte_at(offset + 2) << 16);
    const long_at = (offset: number): number => byte_at(offset) | (byte_at(offset + 1) << 8) | (byte_at(offset + 2) << 16) | (byte_at(offset + 3) << 24);

    const get_body_length = (block_id: TZXBlock, body: number): number => {
        switch (block_id) {
            case TZXBlock.STANDARD_DATA: return 4 + word_at(body + 2);
            case TZXBlock.TURBO_DATA: return 18 + triple_at(body + 15);
            case TZXBlock.PURE_TONE: return 4;
            case TZXBlock.PULSES: return 1 + file[body] * 2;
            case TZXBlock.PURE_DATA: return 10 + triple_at(body + 7);
            case TZXBlock.DIRECT_RECORDING: return 8 + triple_at(body + 5);
            case TZXBlock.PAUSE: case TZXBlock.JUMP: case TZXBlock.LOOP_START: return 2;
            case TZXBlock.GROUP_START: case TZXBlock.TEXT: return 1 + file[body];
            case TZXBlock.GROUP_END: case TZXBlock.LOOP_END: case TZXBlock.RETURN: return 0;
            case TZXBlock.CALL: return 2 + word_at(body) * 2;
            case TZXBlock.SELECT: case TZXBlock.ARCHIVE_INFO: return 2 + word_at(body);
            case TZXBlock.MESSAGE: return 2 + file[body + 1];
            case TZXBlock.HARDWARE: return 1 + file[body] * 3;
            case TZXBlock.EMULATION_INFO: return 8;
            case TZXBlock.CUSTOM_INFO: return 20 + long_at(body + 16);
            case TZXBlock.GLUE: return 9;
            default: return 4 + long_at(body);
        }
    };

    const blocks: Uint8Array[] = [];
    let uses_custom_loader = false;
    let offset = 10;

    while (offset < file.length) {
        const block_id = byte_at(offset) as TZXBlock;
        const body = offset + 1;
        const end = body + get_body_length(block_id, body);

        if (end > file.length) {
            throw new Error("TZX file is cut off partway through a block");
        }

        if (block_id === TZXBlock.STANDARD_DATA) {
            blocks.push(file.subarray(body + 4, end));
        }

        if (CUSTOM_LOADER_BLOCKS.has(block_id)) {
            uses_custom_loader = true;
        }

        offset = end;
    }

    return {blocks, uses_custom_loader};
};
