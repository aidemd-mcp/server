/**
 * How long a hook test waits for an update to land (`expect.poll` options): under the 5 s test limit, and
 * above the 1 s default because each Ink commit starts `tput` synchronously (through `terminal-size`),
 * which takes hundreds of milliseconds on a loaded machine.
 */
const LANDING_LIMIT = { timeout: 4000 };

export default LANDING_LIMIT;
