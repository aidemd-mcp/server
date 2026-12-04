import { useRef, useState } from "react";
import Icon from "@/observer/page/shared/Icon/index.js";
import joinClasses from "@/observer/page/shared/joinClasses/index.js";
import useNarrow from "@/observer/page/shared/useNarrow/index.js";
import TelemetryPanel from "./TelemetryPanel/index.js";
import useDismiss from "./useDismiss/index.js";
import useTelemetry from "./useTelemetry/index.js";

/**
 * The header's always-reachable telemetry control: a `Telemetry` button (with a marker and the name
 * `Telemetry notice not acknowledged` while the notice is unacknowledged) that opens the panel as an
 * overlay under the header, so it never pushes the layout, and as a full-width sheet on a phone.
 * Escape or a press outside closes it and focus returns to the button. Opening reads the state;
 * nothing is recorded until the user clicks Got it.
 */
export default function TelemetryControl({ token }: { token: string }) {
	const [open, setOpen] = useState(false);
	const rootRef = useRef<HTMLDivElement>(null);
	const buttonRef = useRef<HTMLButtonElement>(null);
	const narrow = useNarrow();
	const telemetry = useTelemetry({ token, open });
	useDismiss({ open, rootRef, returnFocusRef: buttonRef, onDismiss: () => setOpen(false) });

	const unacknowledged = telemetry.view !== null && !telemetry.view.noticeShown;
	const close = (): void => {
		setOpen(false);
		buttonRef.current?.focus();
	};
	return (
		<div className="av-tl" ref={rootRef}>
			<button
				type="button"
				ref={buttonRef}
				className="av-btn"
				aria-expanded={open}
				aria-haspopup="dialog"
				aria-label={unacknowledged ? "Telemetry notice not acknowledged" : undefined}
				onClick={() => setOpen(!open)}
			>
				<Icon name="eye" />
				Telemetry
				{unacknowledged && <span className="av-tl-dot" aria-hidden="true" />}
			</button>
			{open && (
				<div className={joinClasses("av-tl-pop", narrow && "sheet")}>
					{telemetry.view === null ? (
						<div className="av-tl-panel" role="dialog" aria-label="Telemetry">
							<p className="tl-state" role="status">
								{telemetry.error ?? "Reading the telemetry state…"}
							</p>
						</div>
					) : (
						<TelemetryPanel
							view={telemetry.view}
							busy={telemetry.busy}
							error={telemetry.error}
							onGotIt={telemetry.gotIt}
							onToggle={telemetry.toggle}
							onClose={close}
						/>
					)}
				</div>
			)}
		</div>
	);
}
