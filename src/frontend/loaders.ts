import {ZXSpectrum} from "../spectrum/machine";
import {parse_tap, parse_tzx} from "../spectrum/tape_formats";

interface LoadedFile {
    title: string | null;
    warning: string | null;
}

const load_sna = (machine: ZXSpectrum, bytes: Uint8Array): LoadedFile => {
    machine.load_snapshot(bytes);

    return {title: null, warning: null};
};

const load_tap = (machine: ZXSpectrum, bytes: Uint8Array): LoadedFile => {
    const {blocks, header_name} = parse_tap(bytes);
    machine.insert_tape(blocks);

    return {title: header_name || null, warning: null};
};

const load_tzx = (machine: ZXSpectrum, bytes: Uint8Array): LoadedFile => {
    const {blocks, uses_custom_loader, archive_info, header_name} = parse_tzx(bytes);
    machine.insert_tape(blocks);

    let title = archive_info.title || header_name || null;
    if (title && archive_info.publisher) {
        const details = [archive_info.publisher, archive_info.year].filter(Boolean).join(", ");
        title += ` (${details})`;
    }

    const warning = uses_custom_loader
        ? `This tape may use a custom loader (${archive_info.loader || "unknown"}), which isn't supported. Trying anyway.`
        : null;

    return {title, warning};
};

const LOADERS: Record<string, ((machine: ZXSpectrum, bytes: Uint8Array) => LoadedFile) | undefined> = {
    sna: load_sna,
    tap: load_tap,
    tzx: load_tzx,
};

// finds how to load a file from its extension, or undefined if it isn't supported
export const get_loader = (path: string) => LOADERS[path.split(".").pop()?.toLowerCase() ?? ""];
