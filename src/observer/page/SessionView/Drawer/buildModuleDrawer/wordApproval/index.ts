import type { SpecApproval } from "@/types/index.js";

/** The word the drawer uses for a spec's approval, or null when the module has no spec to approve. */
export default function wordApproval({ approval }: { approval: SpecApproval | undefined }): string | null {
	if (approval === undefined) return null;
	if (approval === "unreadable") return "approval unreadable";
	return approval;
}
