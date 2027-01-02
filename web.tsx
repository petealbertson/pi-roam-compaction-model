// The personal settings-menu section. It edits the seeded server value at Pi; no conversation command or thing page is registered.

import { Button } from "@earendil-works/elanor-react";
import { defineFacet, idOf, PI_WORKSPACE, Translations } from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import {
	CompressIcon,
	ErrorLine,
	InputRow,
	PickRow,
	RowList,
	RowNote,
	SwitchRow,
	useAction,
	useMessages,
	useThing,
	useThings,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { type PreferenceSectionProps, preferenceSection } from "@earendil-works/pi-roam/v1/web/preferences";
import { ModelPicker, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useState } from "react";
import {
	type CompactionMode,
	type CompactionReason,
	type CompactionSettingsFields,
	CompactionSettingsKind,
	type CustomThresholdSettings,
	withCustomThreshold,
} from "./contract.ts";
import { messages } from "./messages.ts";
import { compactionPlugin } from "./plugin.ts";

export default defineFacet((_host, self) => {
	preferenceSection(self, {
		name: "compaction-model",
		title: messages.message("sectionTitle"),
		icon: CompressIcon,
		component: CompactionModelSection,
	});
	self.contribute(Translations, messages.translations);
});

const READ = ["settings"] as const;

export function CompactionModelSection(_props: PreferenceSectionProps) {
	const { t } = useMessages(messages);
	const list = useThings(PI_WORKSPACE, { kind: CompactionSettingsKind });
	const row = list.kind === "ready" ? list.rows.findLast((each) => !each.hidden) : undefined;
	const thing = row === undefined ? undefined : idOf(CompactionSettingsKind, row);
	const hold = useThing(CompactionSettingsKind, PI_WORKSPACE, thing, READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const edit = held?.can.edit;
	const action = useAction(edit === undefined ? undefined : held);
	if (list.kind === "loading" || (thing !== undefined && hold.kind === "loading"))
		return <RowNote>{t("loading")}</RowNote>;
	if (list.kind !== "ready" || held === undefined) return <RowNote>{t("unavailable")}</RowNote>;

	const settings = held.data.settings;
	const { handoff } = withCustomThreshold(settings);
	const update = (fields: CompactionSettingsFields) => {
		if (edit !== undefined) void action.overlap((ctx) => edit.setFields(fields, ctx));
	};
	const modeOptions = [
		{ value: "follow-main" as const, label: t("followMain") },
		{ value: "dedicated" as const, label: t("dedicated") },
	];
	const toggleReason = (reason: CompactionReason, enabled: boolean) => {
		const reasons = enabled
			? [...new Set([...settings.reasons, reason])]
			: settings.reasons.filter((each) => each !== reason);
		update({ reasons });
	};

	return (
		<div data-compaction-model-settings={compactionPlugin.name}>
			<RowNote>{t("intro")}</RowNote>
			<RowList>
				<PickRow<CompactionMode>
					data={{ "data-compaction-mode": "" }}
					description={t("modeDescription")}
					label={t("mode")}
					onPick={edit === undefined ? undefined : (mode) => update({ mode })}
					options={modeOptions}
					pending={action.pending}
					presentation="dropdown"
					value={settings.mode}
				/>
			</RowList>
			{settings.mode === "dedicated" ? (
				<>
					<DedicatedPicker
						value={settings.model}
						onChange={edit === undefined ? undefined : (model) => update({ model })}
					/>
					<RowNote>{t("fallbackDescription")}</RowNote>
					<RowNote>{t("triggersDescription")}</RowNote>
					<RowList>
						<ReasonRow
							checked={settings.reasons.includes("manual")}
							description={t("manualDescription")}
							disabled={edit === undefined || action.pending}
							label={t("manual")}
							onChange={(enabled) => toggleReason("manual", enabled)}
							reason="manual"
						/>
						<ReasonRow
							checked={settings.reasons.includes("threshold")}
							description={t("thresholdDescription")}
							disabled={edit === undefined || action.pending}
							label={t("threshold")}
							onChange={(enabled) => toggleReason("threshold", enabled)}
							reason="threshold"
						/>
						<ReasonRow
							checked={settings.reasons.includes("overflow")}
							description={t("overflowDescription")}
							disabled={edit === undefined || action.pending}
							label={t("overflow")}
							onChange={(enabled) => toggleReason("overflow", enabled)}
							reason="overflow"
						/>
					</RowList>
				</>
			) : null}
			<CustomThresholdBlock
				value={withCustomThreshold(settings).customThreshold}
				disabled={edit === undefined}
				onSave={(customThreshold) => update({ customThreshold })}
			/>
			<RowList>
				<SwitchRow
					checked={handoff.enabled}
					description={t("handoffInfo")}
					disabled={edit === undefined}
					label={t("handoff")}
					onChange={(enabled) => update({ handoff: { ...handoff, enabled } })}
				/>
				{handoff.enabled && edit !== undefined ? (
					<ThresholdNumberRow
						field="handoff"
						label={t("handoffPercent")}
						description={t("handoffNote")}
						value={handoff.percent}
						onSave={(percent) => update({ handoff: { ...handoff, percent } })}
					/>
				) : null}
			</RowList>
			<ErrorLine text={action.error} />
		</div>
	);
}

function CustomThresholdBlock({
	value,
	disabled,
	onSave,
}: {
	readonly value: CustomThresholdSettings;
	readonly disabled: boolean;
	onSave: (next: CustomThresholdSettings) => void;
}) {
	const { t } = useMessages(messages);
	return (
		<>
			<RowList>
				<SwitchRow
					checked={value.enabled}
					data={{ "data-compaction-custom-threshold": "" }}
					description={t("customThresholdDescription")}
					disabled={disabled}
					label={t("customThreshold")}
					onChange={(enabled) => onSave({ ...value, enabled })}
				/>
				{value.enabled && !disabled ? (
					<>
						<ThresholdNumberRow
							field="tokens"
							label={t("thresholdTokens")}
							description={t("thresholdTokensDescription")}
							value={value.tokens}
							onSave={(tokens) => onSave({ ...value, tokens })}
						/>
						<ThresholdNumberRow
							field="percent"
							label={t("thresholdPercent")}
							description={t("thresholdPercentDescription")}
							value={value.percent}
							onSave={(percent) => onSave({ ...value, percent })}
						/>
					</>
				) : null}
			</RowList>
			{value.enabled ? (
				<RowNote>
					{disabled ? t("customThresholdReadOnly", value.tokens, value.percent) : t("customThresholdNote")}
				</RowNote>
			) : null}
		</>
	);
}

/** Numeric threshold field: edits a draft, commits on Enter or Save, keeps the draft if invalid or unsaved. */
function ThresholdNumberRow({
	field,
	label,
	description,
	value,
	onSave,
}: {
	readonly field: "tokens" | "percent" | "handoff";
	readonly label: string;
	readonly description: string;
	readonly value: number;
	onSave: (next: number) => void;
}) {
	const { t } = useMessages(messages);
	const [draft, setDraft] = useState<string | undefined>(undefined);
	const shown = draft ?? String(value);
	const dirty = draft !== undefined && draft.trim() !== String(value);
	const problem = !dirty ? undefined : problemOf(field, draft ?? "", t);
	const commit = () => {
		if (!dirty || problem !== undefined || draft === undefined) return;
		onSave(Number(draft.trim()));
	};
	return (
		<>
			<InputRow
				data={{ [`data-compaction-threshold-${field}`]: "" }}
				description={description}
				label={label}
				value={shown}
				onChange={setDraft}
				onSubmit={commit}
				end={
					dirty ? (
						<Button data-compaction-threshold-save={field} disabled={problem !== undefined} onClick={commit}>
							{t("save")}
						</Button>
					) : undefined
				}
			/>
			{problem === undefined ? null : <li>{problem}</li>}
		</>
	);
}

function problemOf(
	field: "tokens" | "percent" | "handoff",
	raw: string,
	t: (key: "positiveInteger" | "percentRange") => string,
): string | undefined {
	const text = raw.trim();
	if (!/^\d+$/.test(text)) return field !== "tokens" ? t("percentRange") : t("positiveInteger");
	const value = Number(text);
	if (!Number.isSafeInteger(value) || value < 1) return field !== "tokens" ? t("percentRange") : t("positiveInteger");
	if (field !== "tokens" && value > 100) return t("percentRange");
	return undefined;
}

function DedicatedPicker({
	value,
	onChange,
}: {
	value: ModelChoice | null;
	onChange: ((choice: ModelChoice) => void) | undefined;
}) {
	const { t } = useMessages(messages);
	// PI_WORKSPACE is a lookup sentinel. SessionModels admission checks the actual workspace ID.
	const root = useWorkspace(PI_WORKSPACE, ["info"]);
	const workspace = root.kind === "ready" ? root.held.data.info.workspace : undefined;
	const offered = useSessionModels(workspace, "new");
	if (root.kind === "failed") return <RowNote>{root.error}</RowNote>;
	if (root.kind === "unavailable") return <RowNote>{root.why ?? t("unavailable")}</RowNote>;
	if (offered.kind === "loading") return <RowNote>{t("modelsLoading")}</RowNote>;
	if (offered.kind === "failed") return <RowNote>{offered.error}</RowNote>;
	if (offered.kind === "unavailable") return <RowNote>{offered.why}</RowNote>;
	const empty = !offered.rows.some((row) => row.models.length > 0);
	return (
		<>
			<RowList>
				<ModelPicker
					addProvidersAt={workspace}
					models={offered.rows}
					onChange={onChange}
					value={value}
					variant="rows"
				/>
			</RowList>
			{empty ? (
				<RowNote>{t("modelsEmpty")}</RowNote>
			) : value === null ? (
				<RowNote>{t("modelMissing")}</RowNote>
			) : null}
		</>
	);
}

function ReasonRow({
	reason,
	label,
	description,
	checked,
	disabled,
	onChange,
}: {
	readonly reason: CompactionReason;
	readonly label: string;
	readonly description: string;
	readonly checked: boolean;
	readonly disabled: boolean;
	readonly onChange: (enabled: boolean) => void;
}) {
	return (
		<SwitchRow
			checked={checked}
			data={{ [`data-compaction-reason-${reason}`]: "" }}
			description={description}
			disabled={disabled}
			label={label}
			onChange={onChange}
		/>
	);
}

// The section heading used by settings navigation; exported for page tests.
export const SECTION_TITLE = messages.message("sectionTitle");
export const TRIGGERS_HEADING = messages.message("triggers");
