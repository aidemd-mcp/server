import type { NpxPackageSpec } from "@/types/index.js";
import readNpxPackageSpec from "@/service/install/shared/readNpxPackageSpec/index.js";
import aidePackage from "@/service/install/shared/aidePackage/index.js";

/**
 * The one reading of "the aide entry's npx pin", shared by detection
 * (checkMcpConfig) and the write (movePin) so the two can never disagree on
 * which argument is the pin. Returns null when the entry is not an npx launch of
 * this package, under its current name or a former one, in a form whose spec can
 * be located. A former name is recognized so its pin can be moved to the current
 * name; the spec's `packageName` tells callers which name the entry launches.
 * Another package, `-p`/`--package` and non-string args return null. Pure, never
 * throws.
 */
export default function readAidePin(entry: unknown): NpxPackageSpec | null {
	if (typeof entry !== "object" || entry === null) return null;

	const { command, args } = entry as { command?: unknown; args?: unknown };
	if (typeof command !== "string") return null;
	if (!Array.isArray(args) || !args.every((arg) => typeof arg === "string")) return null;

	const spec = readNpxPackageSpec({ command, args });
	if (spec === null) return null;
	const names: readonly string[] = [aidePackage.name, ...aidePackage.formerNames];
	if (!names.includes(spec.packageName)) return null;

	return spec;
}
