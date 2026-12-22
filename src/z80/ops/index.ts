import {register} from "./registry";
import {register_loads} from "./loads";

// NOP
register(0x00, () => 4);

register_loads();

export {_internal_handle as handle} from "./registry";
