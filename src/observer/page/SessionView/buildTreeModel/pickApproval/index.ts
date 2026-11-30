import type { ModuleRow } from "@/observer/page/types/index.js";

/**
 * The approval mark a module's node wears. Only a proposed spec and one whose approval could not be
 * read are marked; an approved spec, nearly every spec, and a module with no intent spec have none.
 */
export default function pickApproval({ module }: { module: ModuleRow }): "proposed" | "unreadable" | null {
	if (module.approval === "proposed" || module.approval === "unreadable") return module.approval;
	return null;
}
