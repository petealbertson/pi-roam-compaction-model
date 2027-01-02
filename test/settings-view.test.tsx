// roam-test: server test/catalog.node.ts

import assert from "node:assert/strict";
import { it } from "node:test";
import { SessionModels } from "@earendil-works/pi-roam/v1/providers";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { FIRST_CUSTOM_THRESHOLD } from "../contract.ts";
import { messages } from "../messages.ts";
import { compactionPlugin } from "../plugin.ts";
import { CompactionModelSection } from "../web.tsx";
import { addProvider } from "./catalog.node.ts";

async function settings(as: "owner" | "viewer" = "owner") {
	const page = await componentPage({ as });
	if (as === "viewer") {
		const by = { kind: "plugin", plugin: compactionPlugin.name } as const;
		await page.things.setRole({
			workspace: page.pi,
			party: { kind: "person", person: page.person },
			role: "viewer",
			source: by,
			by,
		});
	}
	page.render(<CompactionModelSection onPiece={() => {}} piece={[]} />);
	await page.screen.findByText("Follow main model");
	return page;
}
async function dedicated(state: "ready" | "refuse" | "gate" = "ready") {
	const page = await settings();
	if (state === "gate") page.frames.gate(SessionModels.name);
	if (state === "refuse") page.calls.refuseHolds(SessionModels, "Catalog unavailable");
	const button = page.screen.getByText("Follow main model").closest("button");
	assert.ok(button);
	await page.user.click(button);
	await page.user.click(await page.screen.findByText("Use dedicated model"));
	await page.screen.findByText("Manual compaction");
	return page;
}
it("shows an empty catalog without blocking trigger changes", async () => {
	const page = await dedicated();
	await page.loaded();

	await page.screen.findByText(/No models available/);
	const manual = page.screen.getByRole("switch", { name: /Manual compaction/ });
	await page.user.click(manual);
	await waitFor(() => assert.equal(manual.getAttribute("aria-checked"), "false"));
});
it("explains unavailable models", async () => {
	const page = await dedicated("refuse");
	await page.screen.findByText("Catalog unavailable");
});
it("validates and stores a threshold without a dedicated model", async () => {
	const page = await settings();
	const toggle = page.screen.getByRole("switch", { name: /Custom compaction threshold/ });
	await page.user.click(toggle);
	const input = (await page.screen.findAllByRole("textbox"))[1]!;
	await page.user.click(input);
	await page.user.keyboard("{Control>}a{/Control}150");
	await page.screen.findByText("Enter a whole number from 1 to 100.");
	assert.ok((page.screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled);
	await page.user.keyboard("{Control>}a{/Control}20{Enter}");
	await page.loaded();
	assert.deepEqual(page.calls.log.findLast((c) => c.method === "setFields")?.args[0], {
		customThreshold: { ...FIRST_CUSTOM_THRESHOLD, enabled: true, percent: 20 },
	});
	await page.user.click(toggle);
	await page.loaded();
	assert.equal(page.screen.queryAllByRole("textbox").length, 1);
});
it("is read-only without Edit", async () => {
	const page = await settings("viewer");
	assert.equal(page.screen.getByText("Follow main model").closest("button"), null);
});
it("offers English and both Simplified Chinese locale names", () => {
	assert.deepEqual(
		messages.translations.map((entry) => entry.locale),
		["en", "zh-CN", "zh-Hans"],
	);
});
it("replaces loading with a usable picker when the catalog arrives", async () => {
	const page = await dedicated("gate");
	try {
		await page.screen.findByText("Loading available models…");
		assert.equal(page.screen.queryByRole("combobox", { name: "Model" }), null);
	} finally {
		page.frames.release();
	}
	await page.screen.findByRole("combobox", { name: "Model" });
});
it("picks a dedicated reasoning model and level from a newly added provider", async () => {
	const page = await dedicated();
	await page.screen.findByText(/No models available/);
	const provider = await addProvider(page.pi);
	await page.screen.findByText(/No dedicated model is selected/);
	await page.user.click(page.screen.getByRole("combobox", { name: "Model" }));
	await page.user.click(await page.screen.findByRole("option", { name: /faux-thinking/ }));
	const level = await page.screen.findByLabelText(/Thinking level/i);
	await page.user.click(level);
	await page.user.click(await page.screen.findByRole("option", { name: "high" }));
	await page.loaded();
	assert.deepEqual(page.calls.log.findLast((c) => c.method === "setFields")?.args[0], {
		model: { provider, model: "faux-thinking", thinking: "high" },
	});
});
it("defaults to handoff first at 70%, saves edits and disables cleanly", async () => {
	const page = await settings();
	const toggle = page.screen.getByRole("switch", { name: /Handoff first/ });
	assert.equal(toggle.getAttribute("aria-checked"), "true");
	const input = page.screen.getByRole("textbox") as HTMLInputElement;
	assert.equal(input.value, "70");
	await page.user.click(input);
	await page.user.keyboard("{Control>}a{/Control}65{Enter}");
	await page.loaded();
	assert.deepEqual(page.calls.log.findLast((c) => c.method === "setFields")?.args[0], {
		handoff: { enabled: true, percent: 65 },
	});
	await page.user.click(toggle);
	await waitFor(() => assert.equal(page.screen.queryAllByRole("textbox").length, 0));
});
