import type { FixtureModule } from "@/observer/seedFixtures/types/index.js";

/**
 * The `s-proposed` project's intent specs, root first: an approved tree with one existing branch (`src/tools`)
 * and a proposed `src/billing` branch the structure phase has just laid out, plus one spec whose approval line
 * holds an invalid value so the page's unreadable badge can be seen.
 */
const STRUCTURE: FixtureModule[] = [
	{ path: "", desc: "billing-suite: invoicing and refunds for the studio", alignment: "unreviewed", approval: "approved" },
	{ path: "src", desc: "Application code", alignment: "unreviewed", approval: "approved" },
	{ path: "src/tools", desc: "Command handlers the studio staff run", alignment: "aligned", approval: "approved" },
	{
		path: "src/tools/score",
		desc: "Ranks specs by alignment and open work so the next agent knows where to start",
		alignment: "aligned",
		approval: "approved",
	},
	{ path: "src/billing", desc: "Everything the studio bills: invoices, refunds and the ledger", alignment: "unreviewed", approval: "proposed" },
	{ path: "src/billing/invoices", desc: "Builds and sends one invoice per booking", alignment: "unreviewed", approval: "proposed" },
	{ path: "src/billing/invoices/render", desc: "Lays an invoice out as a printable document", alignment: "unreviewed", approval: "proposed" },
	{ path: "src/billing/refunds", desc: "Pays back a booking in full or in part", alignment: "unreviewed", approval: "proposed" },
	{ path: "src/billing/ledger", desc: "Records every charge and refund in one running balance", alignment: "unreviewed", approval: "unset-value" },
];

export default STRUCTURE;
