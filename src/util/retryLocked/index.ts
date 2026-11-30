const LOCK_CODES: ReadonlySet<string> = new Set(["EPERM", "EACCES", "EBUSY"]);

const RETRY_DELAYS_MS = [100, 200, 400] as const;

/** Whether the error is the kind another process causes by holding a file (Windows). */
function isLocked(error: unknown): boolean {
	const code = (error as NodeJS.ErrnoException | null)?.code;
	return typeof code === "string" && LOCK_CODES.has(code);
}

/**
 * Runs a filesystem operation that another process may be holding open. On EPERM,
 * EACCES or EBUSY it tries again after 100, 200 and 400 ms, then throws the last
 * error; any other error is thrown at once.
 */
export default async function retryLocked<T>({ run }: { run: () => Promise<T> }): Promise<T> {
	for (const delay of RETRY_DELAYS_MS) {
		try {
			return await run();
		} catch (error) {
			if (!isLocked(error)) throw error;
			await new Promise((resolve) => setTimeout(resolve, delay));
		}
	}
	return run();
}
