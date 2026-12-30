import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { caseServer, owner, TEST_MODEL_PROVIDER, testModelProvider } from "@earendil-works/pi-roam/v1/testing";
export function server() {
	return { options: { plugins: [TEST_MODEL_PROVIDER] } };
}
export async function addProvider(workspace: WorkspaceId) {
	const instance = caseServer();
	const by = await owner(instance, context);
	return testModelProvider(instance, { workspace, by }, context);
}
