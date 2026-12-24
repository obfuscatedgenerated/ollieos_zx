export interface ParsedTape {
    blocks: Uint8Array[];
    header_name: string | null;
}

export interface ParsedTZX extends ParsedTape {
    uses_custom_loader: boolean;
    archive_info: TZXArchiveInfo;
}

export interface TZXArchiveInfo {
    title?: string;
    publisher?: string;
    author?: string;
    year?: string;
    language?: string;
    kind?: string;
    price?: string;
    loader?: string;
    origin?: string;
    comment?: string;
}

// flag, 17 bytes of header, checksum
const HEADER_BLOCK_LENGTH = 19;
const HEADER_FLAG = 0x00;

// gets the program name from the tape's first header, which is what the rom prints as it loads
const get_header_name = (blocks: Uint8Array[]): string | null => {
    const header = blocks[0];
    if (!header || header.length !== HEADER_BLOCK_LENGTH || header[0] !== HEADER_FLAG) {
        return null;
    }

    // 10 characters padded with spaces, some games put colour codes or basic keywords in here so drop those
    const name = String.fromCharCode(...header.subarray(2, 12))
        .replace(/[^\x20-\x7E]/g, "")
        .trim();

    return name || null;
};

// splits a .tap file into its blocks, without the 2 byte length in front of each
export const parse_tap = (file: Uint8Array): ParsedTape => {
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

    return {blocks, header_name: get_header_name(blocks)};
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

// the type byte of each archive info entry
const ARCHIVE_FIELDS: Record<number, keyof TZXArchiveInfo | undefined> = {
    0x00: "title",
    0x01: "publisher",
    0x02: "author",
    0x03: "year",
    0x04: "language",
    0x05: "kind",
    0x06: "price",
    0x07: "loader",
    0x08: "origin",
    0xFF: "comment",
};

export const parse_tzx = (file: Uint8Array): ParsedTZX => {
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

    // all low byte first
    const word_at = (offset: number): number => byte_at(offset) | (byte_at(offset + 1) << 8);
    const triple_at = (offset: number): number => word_at(offset) | (byte_at(offset + 2) << 16);
    // >>> 0 stops large values coming out negative
    const long_at = (offset: number): number => (word_at(offset) | (word_at(offset + 2) << 16)) >>> 0;

    const get_body_length = (block_id: TZXBlock, body: number): number => {
        switch (block_id) {
            case TZXBlock.STANDARD_DATA: return 4 + word_at(body + 2);
            case TZXBlock.TURBO_DATA: return 18 + triple_at(body + 15);
            case TZXBlock.PURE_TONE: return 4;
            case TZXBlock.PULSES: return 1 + byte_at(body) * 2;
            case TZXBlock.PURE_DATA: return 10 + triple_at(body + 7);
            case TZXBlock.DIRECT_RECORDING: return 8 + triple_at(body + 5);
            case TZXBlock.PAUSE: case TZXBlock.JUMP: case TZXBlock.LOOP_START: return 2;
            case TZXBlock.GROUP_START: case TZXBlock.TEXT: return 1 + byte_at(body);
            case TZXBlock.GROUP_END: case TZXBlock.LOOP_END: case TZXBlock.RETURN: return 0;
            case TZXBlock.CALL: return 2 + word_at(body) * 2;
            case TZXBlock.SELECT: case TZXBlock.ARCHIVE_INFO: return 2 + word_at(body);
            case TZXBlock.MESSAGE: return 2 + byte_at(body + 1);
            case TZXBlock.HARDWARE: return 1 + byte_at(body) * 3;
            case TZXBlock.EMULATION_INFO: return 8;
            case TZXBlock.CUSTOM_INFO: return 20 + long_at(body + 16);
            case TZXBlock.GLUE: return 9;
            // every newer block starts with its own length
            default: return 4 + long_at(body);
        }
    };

    const read_archive_info = (body: number): TZXArchiveInfo => {
        const info: TZXArchiveInfo = {};

        // skip the block's length, then each entry is a type, a length and that much text
        const count = byte_at(body + 2);
        let entry = body + 3;

        for (let index = 0; index < count; index++) {
            const field = ARCHIVE_FIELDS[byte_at(entry)];
            const text_start = entry + 2;
            const text_end = text_start + byte_at(entry + 1);

            if (field) {
                info[field] = String.fromCharCode(...file.subarray(text_start, text_end)).trim();
            }

            entry = text_end;
        }

        return info;
    };

    const blocks: Uint8Array[] = [];
    let uses_custom_loader = false;
    let archive_info: TZXArchiveInfo = {};

    // after the file header
    let offset = 10;

    while (offset < file.length) {
        const block_id = byte_at(offset) as TZXBlock;
        const body = offset + 1;
        const end = body + get_body_length(block_id, body);

        if (end > file.length) {
            throw new Error("TZX file is cut off partway through a block");
        }

        if (block_id === TZXBlock.STANDARD_DATA) {
            // skip the pause and length, leaving the same thing as a .tap block
            blocks.push(file.subarray(body + 4, end));
        } else if (block_id === TZXBlock.ARCHIVE_INFO) {
            archive_info = read_archive_info(body);
        } else if (CUSTOM_LOADER_BLOCKS.has(block_id)) {
            uses_custom_loader = true;
        }

        offset = end;
    }

    if (blocks.length === 0) {
        throw new Error("No standard blocks found, this tape can't be loaded");
    }

    return {
        blocks,
        header_name: get_header_name(blocks),
        uses_custom_loader,
        archive_info,
    };
};
