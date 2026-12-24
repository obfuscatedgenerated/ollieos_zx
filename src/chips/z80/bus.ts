import type {uint16, uint8} from "../../types";

export interface Bus {
    read_memory(address: uint16): uint8;
    write_memory(address: uint16, value: uint8): void;
    read_port(address: uint16): uint8;
    write_port(address: uint16, value: uint8): void;
}
