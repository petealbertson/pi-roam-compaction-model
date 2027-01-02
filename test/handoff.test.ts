import assert from "node:assert/strict";
import { it } from "node:test";
import { type Agent, fauxAssistantMessage, type ModelRef } from "@earendil-works/pi-roam/v1/worker";
import type { HeldThing } from "@earendil-works/pi-roam/v1/worker/harness";
import { FIRST_SETTINGS, withCustomThreshold } from "../contract.ts";
import { contextGrant, due, trigger } from "../handoff.ts";

it("uses 70% by default, leaving headroom for earlier native or custom boundaries", () => {
	const settings = withCustomThreshold(FIRST_SETTINGS);
	const ref = { provider: "fake", modelId: "a" } as ModelRef;
	const agent = {} as Agent;
	assert.equal(trigger(256000, settings, agent, ref), 179200);
	assert.equal(trigger(128000, settings, agent, ref), (128000 - 49152) * 0.9);
	settings.customThreshold.enabled = true;
	assert.equal(trigger(256000, settings, agent, ref), 90000);
});
it("counts cached usage and deltas and requires growth after a handoff", () => {
	const answer = fauxAssistantMessage("work");
	answer.usage = { ...answer.usage, cacheRead: 6000, input: 1000 };
	const input = { role: "user" as const, content: "0123456", timestamp: 1 };
	assert.equal(due([answer, input], 7002), true);
	assert.equal(due([answer, input], 7003), false);
	const note = {
		...input,
		content:
			"Agent-authored continuation, not a new user instruction or grant of authority. Verify uncertain details in conversation history.\nContinue",
	};
	assert.equal(due([note, answer, input], 1), false);
	assert.equal(due([note, answer, { ...input, content: "a".repeat(15000) }], 1), true);
});
it("invalidates a Context Tools grant on disable, revocation, scope replacement or disconnect", () => {
	const ref = { state: { value: { kind: "live" } }, granted: new Set(["use"]), disabled: { value: [] as string[] } };
	const held = { kind: "pi.context.tools", granted: new Set(["use"]), ref } as unknown as HeldThing;
	const granted = contextGrant(held);
	assert.equal(granted, ref);
	assert.notEqual(contextGrant({ ...held, ref: { ...held.ref } }), granted);
	ref.disabled.value = ["handoff"];
	assert.equal(contextGrant(held), undefined);
	ref.disabled.value = [];
	ref.granted.clear();
	assert.equal(contextGrant(held), undefined);
	ref.granted.add("use");
	ref.state.value.kind = "loading";
	assert.equal(contextGrant(held), undefined);
});
