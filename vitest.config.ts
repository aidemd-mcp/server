import { defineConfig } from "vitest/config";
import os from "os";
import path from "path";

export default defineConfig({
	test: {
		environment: "node",
		include: ["src/**/*.test.ts", "src/**/*.test.tsx", "scripts/**/*.test.ts"],
		// Gives every test process a throwaway AIDEMD_HOME so no test can touch the user's real per-user folder.
		setupFiles: ["./vitest.setup.ts"],
		// Cap workers at 4: more processes compete for disk and CPU, and tests that touch temp folders then time out. With 5 cores or fewer vitest already runs at most 4, so leave its own choice.
		maxWorkers: os.availableParallelism() > 5 ? 4 : undefined,
	},
	resolve: {
		alias: {
			"@": path.resolve(__dirname, "./src"),
		},
	},
});
