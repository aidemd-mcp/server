/**
 * The address of the AIDEMD Cloud listener: the only place it lives. There is
 * no environment or config override (brief commitment 14), so what leaves the
 * machine can only go where this constant says.
 *
 * `null` means this build has no listener: `postPing` makes no request and
 * answers `UNREACHABLE`, so days are claimed and dropped and nothing is sent
 * (brief commitment 30). The real URL is set in a later release.
 */
const listenerEndpoint: string | null = null;

export default listenerEndpoint;
