import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { setImmediate as next_turn } from "node:timers/promises";
import { TestBus, type PortAccess } from "./bus";
import { create_cpu, type CpuState, type TestCpu } from "./cpu";
import { fetch_missing } from "./fetch";
import { DATA_DIR, select_files } from "./opcodes";

type TestState = CpuState & { ram: [address: number, value: number][] };

interface TestCase {
    name: string;
    initial: TestState;
    final: TestState;
    cycles: unknown[];
    ports?: PortAccess[];
}

// bits 3 and 5 of F are undocumented. change this to 0xFF to test them too
const FLAG_MASK = 0xD7;

const REGISTERS = [
    "a", "f", "b", "c", "d", "e", "h", "l", "i", "r", "ix", "iy", "sp", "pc",
    "af_", "bc_", "de_", "hl_", "im", "iff1", "iff2",
] as const satisfies readonly (keyof CpuState)[];

const hex = (value: number | undefined, digits: number): string => {
    return value === undefined ? "nothing" : `0x${value.toString(16).toUpperCase().padStart(digits, "0")}`;
};

const format_flags = (flags: number): string => {
    return [..."SZ5H3PNC"].map((letter, index) => flags & (0x80 >> index) ? letter : "-").join("");
};

const format_port = (access: PortAccess | undefined): string => {
    return access ? `${access[2] === "r" ? "read" : "write"} ${hex(access[0], 4)} = ${hex(access[1], 2)}` : "nothing";
};

const find_differences = (test_case: TestCase, actual: CpuState, cycles: number, bus: TestBus): string[] => {
    const differences: string[] = [];
    const report = (label: string, expected: string, received: string): void => {
        differences.push(`${label}: expected ${expected}, got ${received}`);
    };

    for (const register of REGISTERS) {
        const expected_value = test_case.final[register];
        const actual_value = actual[register];

        if (register === "f") {
            if ((expected_value & FLAG_MASK) !== (actual_value & FLAG_MASK)) {
                report("f", format_flags(expected_value & FLAG_MASK), format_flags(actual_value & FLAG_MASK));
            }
        } else if (expected_value !== actual_value) {
            report(register, hex(expected_value, 2), hex(actual_value, 2));
        }
    }

    const expected_ram = new Map(test_case.final.ram);
    for (const address of new Set([...expected_ram.keys(), ...bus.touched])) {
        const expected_value = expected_ram.get(address);
        const actual_value = bus.read_memory(address);

        if (expected_value === undefined) {
            differences.push(`memory ${hex(address, 4)}: shouldn't have been written, got ${hex(actual_value, 2)}`);
        } else if (expected_value !== actual_value) {
            report(`memory ${hex(address, 4)}`, hex(expected_value, 2), hex(actual_value, 2));
        }
    }

    const expected_ports = test_case.ports ?? [];
    for (let index = 0; index < Math.max(expected_ports.length, bus.port_accesses.length); index++) {
        const expected_access = format_port(expected_ports[index]);
        const actual_access = format_port(bus.port_accesses[index]);

        if (expected_access !== actual_access) {
            report(`port access ${index + 1}`, expected_access, actual_access);
        }
    }

    if (cycles !== test_case.cycles.length) {
        report("cycles", String(test_case.cycles.length), String(cycles));
    }

    return differences;
};

// a stack trace into this file says nothing about the cpu, so failures only carry their message
const fail = (message: string): never => {
    const error = new Error(message);
    error.stack = message;
    throw error;
};

const run_file = (file: string, cpu: TestCpu, bus: TestBus): void => {
    const test_cases: TestCase[] = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), "utf8"));

    for (const [index, test_case] of test_cases.entries()) {
        bus.prepare(test_case.initial.ram, test_case.ports ?? []);
        cpu.load_state(test_case.initial);

        const cycles = cpu.step();
        const differences = find_differences(test_case, cpu.save_state(), cycles, bus);

        if (differences.length > 0) {
            const before = REGISTERS.map((register) => `${register}=${hex(test_case.initial[register], 2)}`).join(" ");
            fail([
                `case "${test_case.name}" failed after ${index} passed`,
                ...differences,
                `before: ${before}`,
            ].join("\n"));
        }
    }
};

// selectors that run the interrupt tests
const INTERRUPT_SELECTORS = ["interrupts", "downloaded", "all"];

const USAGE = `Choose which opcodes to test:

  npm test -- 80            one opcode
  npm test -- 80-bf         a range
  npm test -- cb            everything with that prefix
  npm test -- "ed 40-7f"    a range with a prefix
  npm test -- interrupts    the interrupt tests
  npm test -- downloaded    everything already downloaded, and interrupts
  npm test -- all           everything, and interrupts (about 1 GB to download)

You can give several at once, e.g. npm test -- 00 40-75 cb`;

const find_downloaded = (): string[] => {
    const downloaded = fs.existsSync(DATA_DIR)
        ? fs.readdirSync(DATA_DIR).filter((file) => file.endsWith(".json")).sort()
        : [];

    if (downloaded.length === 0) {
        throw new Error("Nothing downloaded yet. Choose some opcodes first, e.g. npm test -- 80-bf");
    }

    return downloaded;
};

const find_files = (selectors: string[]): string[] => {
    const files = select_files(selectors.filter((selector) => !["interrupts", "downloaded"].includes(selector)));

    if (!selectors.includes("downloaded")) {
        return files;
    }

    return [...new Set([...files, ...find_downloaded()])];
};

const main = async (): Promise<void> => {
    const selectors = process.argv.slice(2);
    if (selectors.length === 0) {
        console.log(USAGE);
        process.exitCode = 1;
        return;
    }

    const files = find_files(selectors);
    await fetch_missing(files);

    if (selectors.some((selector) => INTERRUPT_SELECTORS.includes(selector))) {
        // this file adds its tests as it's imported
        await import("./interrupts");
    }

    const bus = new TestBus();
    const cpu = create_cpu(bus);

    for (const file of files) {
        test(path.basename(file, ".json"), async () => {
            // lets any errors print before starting the next one
            await next_turn();
            run_file(file, cpu, bus);
        });
    }
};

main().catch((error: Error) => {
    console.error(error.message);
    process.exit(1);
});
