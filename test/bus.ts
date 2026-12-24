import {Bus} from "../src/chips/z80/bus";
import {to_uint8, uint8} from "../src/types";

export type PortAccess = [address: number, value: number, direction: "r" | "w"];

/**
 * 64 KB of writable memory, and ports that replay the values a test expects.
 */
export class TestBus implements Bus {
    readonly #memory = new Uint8Array(0x10000);
    readonly #touched = new Set<number>();
    #expected_ports: PortAccess[] = [];
    #port_accesses: PortAccess[] = [];

    /** Clears whatever the last case changed, then loads the next one. */
    prepare(ram: [address: number, value: number][], expected_ports: PortAccess[]): void {
        for (const address of this.#touched) {
            this.#memory[address] = 0;
        }

        this.#touched.clear();
        this.#expected_ports = expected_ports;
        this.#port_accesses = [];

        for (const [address, value] of ram) {
            this.write_memory(address, value);
        }
    }

    read_memory(address: number): uint8 {
        return to_uint8(this.#memory[address & 0xFFFF]);
    }

    write_memory(address: number, value: number): void {
        this.#touched.add(address & 0xFFFF);
        this.#memory[address & 0xFFFF] = value;
    }

    read_port(address: number): uint8 {
        const expected = this.#expected_ports[this.#port_accesses.length];
        const value = to_uint8(expected?.[2] === "r" ? expected[1] : 0xFF);

        this.#port_accesses.push([address & 0xFFFF, value, "r"]);
        return value;
    }

    write_port(address: number, value: number): void {
        this.#port_accesses.push([address & 0xFFFF, value & 0xFF, "w"]);
    }

    /** Every address loaded or written during this case. */
    get touched(): ReadonlySet<number> {
        return this.#touched;
    }

    get port_accesses(): readonly PortAccess[] {
        return this.#port_accesses;
    }
}
