import {register} from "./registry";
import {register_loads} from "./loads";
import {register_jumps} from "./jumps";
import {register_arithmetic} from "./arithmetic";
import {register_accumulator} from "./accumulator";
import {register_control} from "./control";
import {register_bit} from "./bits";
import {register_extended} from "./extended";
import {register_indexed} from "./indexed";

// NOP
register(0x00, () => 4);

register_loads();
register_jumps();
register_arithmetic();
register_accumulator();
register_control();

// 0xCB
register_bit();

// 0xED
register_extended();

// 0xDD, 0xFD
register_indexed();

export {_internal_handle as handle} from "./registry";
