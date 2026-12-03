import { createHash } from "node:crypto";

/**
 * Fingerprint a retired file's text as the lowercase hex SHA-256 of its UTF-8
 * bytes after every CRLF becomes LF. Line endings are the only normalization:
 * a CRLF checkout of an untouched release must match its fingerprint, while any
 * real edit (trailing space, blank line, wording) must not.
 */
export default function fingerprintRetiredFile(text: string): string {
	return createHash("sha256").update(text.replace(/\r\n/g, "\n"), "utf8").digest("hex");
}
