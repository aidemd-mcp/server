import { randomUUID } from "node:crypto";

let token: string | null = null;

/**
 * The name of this process's tally file: one `crypto.randomUUID()` per server
 * process, drawn the first time it is asked for and the same after. Never the
 * pid, which the operating system reuses, so two servers never share a file.
 * Drawn on first write, so a server that is never called creates nothing.
 */
export default function processToken(): string {
	if (token === null) token = randomUUID();
	return token;
}
