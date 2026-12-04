import Icon from "@/observer/page/shared/Icon/index.js";
import type { TelemetryView } from "@/observer/types/index.js";
import describeTelemetryState from "../describeTelemetryState/index.js";

/**
 * The telemetry panel's content: the notice text as the observer serves it, with a Got it button
 * only while the notice is unacknowledged (only its click records it; nothing is called on render),
 * the state line, the on/off switch (worded On or Off so state is never colour alone; disabled, with
 * the reason beside it, when CI or an environment switch forces the answer), the observer's message
 * when the last write failed, and a close button. Buttons are disabled while a write is in flight.
 */
export default function TelemetryPanel({
	view,
	busy,
	error,
	onGotIt,
	onToggle,
	onClose,
}: {
	view: TelemetryView;
	busy: boolean;
	error: string | null;
	onGotIt(): void;
	onToggle(value: "on" | "off"): void;
	onClose(): void;
}) {
	const state = describeTelemetryState(view);
	const next = state.toggle === "on" ? "off" : "on";
	return (
		<div className="av-tl-panel" role="dialog" aria-labelledby="tl-title">
			<div className="tl-h">
				<h2 id="tl-title" className="tl-title">
					Telemetry
				</h2>
				<button type="button" className="av-btn icon ghost" aria-label="Close telemetry" onClick={onClose}>
					<Icon name="close" size="lg" />
				</button>
			</div>
			<p className="tl-notice">{view.noticeText}</p>
			{!view.noticeShown && (
				<button type="button" className="av-btn tl-gotit" disabled={busy} onClick={onGotIt}>
					Got it
				</button>
			)}
			<p className="tl-state" role="status">
				{state.line}
			</p>
			<div className="tl-switch-row">
				<button
					type="button"
					className="av-btn tl-switch"
					role="switch"
					aria-checked={state.toggle === "on"}
					aria-describedby={state.disabledReason === null ? undefined : "tl-why"}
					disabled={state.toggleDisabled || busy}
					onClick={() => onToggle(next)}
				>
					{state.toggle === "on" ? "On" : "Off"}
				</button>
				{state.disabledReason !== null && (
					<span id="tl-why" className="tl-why">
						{state.disabledReason}
					</span>
				)}
			</div>
			{error !== null && (
				<p className="tl-error" role="alert">
					{error}
				</p>
			)}
		</div>
	);
}
