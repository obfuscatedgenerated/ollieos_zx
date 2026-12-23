import {register} from "./registry";
import {register_loads} from "./loads";
import {register_jumps} from "./jumps";
import {register_arithmetic} from "./arithmetic";
import {register_accumulator} from "./accumulator";

// NOP
register(0x00, () => 4);

register_loads();
register_jumps();
register_arithmetic();
register_accumulator();

export {_internal_handle as handle} from "./registry";
