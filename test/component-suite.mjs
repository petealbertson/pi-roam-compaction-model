// Roam's test server loads the enclosing plugin directory. Like harness.test.ts,
// isolate its sources from the checkout's node_modules (otherwise facet imports
// resolve outside the plugin). Keep dev dependencies in an ancestor for Node.
import { spawnSync } from "node:child_process";
import { copyFileSync, globSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";

const cwd = mkdtempSync("component-suite-");
try {
	mkdirSync(join(cwd, "test"));
	for (const file of globSync(["plugin.json", "package.json", "*.ts", "*.tsx", "test/*.test.tsx", "test/*.node.ts"]))
		copyFileSync(file, join(cwd, file));
	const run = spawnSync(
		process.execPath,
		[
			"--disable-warning=ExperimentalWarning",
			"--import",
			"@earendil-works/pi-roam/v1/testing/register",
			"--test",
			"--test-timeout=120000",
			"--test-force-exit",
			"test/*.test.tsx",
		],
		{ cwd, stdio: "inherit" },
	);
	if (run.error) throw run.error;
	process.exitCode = run.status ?? 1;
} finally {
	rmSync(cwd, { recursive: true, force: true });
}
