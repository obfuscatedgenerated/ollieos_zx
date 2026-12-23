import path from "node:path";

export const DATA_DIR = path.resolve("test", "data");

const PREFIX_BYTES = [0xCB, 0xDD, 0xED, 0xFD];

const to_hex = (value: number): string => value.toString(16).padStart(2, "0");

const byte_range = (first: number, last: number): number[] => {
    return Array.from({length: last - first + 1}, (_, offset) => first + offset);
};

const ALL_BYTES = byte_range(0x00, 0xFF);
const UNPREFIXED_BYTES = ALL_BYTES.filter((byte) => !PREFIX_BYTES.includes(byte));
const ED_BYTES = [
    ...byte_range(0x40, 0x7F),
    ...byte_range(0xA0, 0xA3),
    ...byte_range(0xA8, 0xAB),
    ...byte_range(0xB0, 0xB3),
    ...byte_range(0xB8, 0xBB),
];

// every opcode the test data covers, by prefix
const OPCODES_BY_PREFIX: Record<string, number[]> = {
    "": UNPREFIXED_BYTES,
    "cb": ALL_BYTES,
    "ed": ED_BYTES,
    "dd": UNPREFIXED_BYTES,
    "fd": UNPREFIXED_BYTES,
    "dd cb": ALL_BYTES,
    "fd cb": ALL_BYTES,
};

const file_name = (prefix: string, opcode: number): string => {
    // the offset comes before the opcode in these, which the test data names __
    const separator = prefix.endsWith(" cb") ? " __ " : " ";
    return `${prefix}${prefix ? separator : ""}${to_hex(opcode)}.json`;
};

const select_one = (selector: string): string[] => {
    const normalised = selector.trim().toLowerCase().replace(/\s+/g, " ");

    if (normalised === "all") {
        return Object.entries(OPCODES_BY_PREFIX).flatMap(([prefix, opcodes]) => {
            return opcodes.map((opcode) => file_name(prefix, opcode));
        });
    }

    if (normalised && normalised in OPCODES_BY_PREFIX) {
        return OPCODES_BY_PREFIX[normalised].map((opcode) => file_name(normalised, opcode));
    }

    const match = /^(?:(.+) )?([0-9a-f]{2})(?:-([0-9a-f]{2}))?$/.exec(normalised);
    const prefix = match?.[1] ?? "";

    if (!match || !(prefix in OPCODES_BY_PREFIX)) {
        throw new Error(`"${selector}" isn't a valid selector. Try 80, 80-bf, cb, "ed 40-7f", "dd cb", interrupts, downloaded or all.`);
    }

    const first = parseInt(match[2], 16);
    const last = parseInt(match[3] ?? match[2], 16);
    const files = OPCODES_BY_PREFIX[prefix]
        .filter((opcode) => opcode >= first && opcode <= last)
        .map((opcode) => file_name(prefix, opcode));

    if (files.length === 0) {
        throw new Error(`"${selector}" doesn't match any opcodes in the test data.`);
    }

    return files;
};

/** Turns selectors from the command line into test data file names. */
export const select_files = (selectors: string[]): string[] => {
    return [...new Set(selectors.flatMap(select_one))];
};
