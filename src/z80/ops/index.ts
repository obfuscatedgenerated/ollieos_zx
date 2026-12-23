import {register} from "./registry";
import {register_loads} from "./loads";
import {register_jumps} from "./jumps";

// NOP
register(0x00, () => 4);

register_loads();
register_jumps();

export {_internal_handle as handle} from "./registry";
