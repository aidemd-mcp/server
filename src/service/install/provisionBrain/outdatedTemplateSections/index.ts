import type { BrainSectionMarker, OutdatedSectionVersion } from "@/types/index.js";

/**
 * Every known outdated version of a bundled brain.aide template section,
 * recorded as the fingerprint of its normalized text (see `fingerprintSection`)
 * and a free-text `seenIn` label. The record holds fingerprints, not texts: the
 * detector only has to answer "is this section a known old version?", and the
 * offered `before` is always the user's own bytes.
 *
 * A section is stale only when its fingerprint is listed here and differs from
 * the current template's own fingerprint. A section that matches nothing here
 * is a customization and is never flagged.
 *
 * Whenever a template section's text changes, append its previous fingerprint
 * to the matching marker below (the drift pin in this module's test fails until
 * you do), then update that pin.
 */
const outdatedTemplateSections: Partial<Record<BrainSectionMarker, readonly OutdatedSectionVersion[]>> = {
	orientation: [
		{
			fingerprint: "c515892fef8c52346db03d53058fda024a0d18882445426c1ca10853faefbe71",
			seenIn: "v0.5.3–v0.9.0 (c0c7fa1–91ebd58)",
		},
		{
			fingerprint: "19dfe51a21f38ed8372971458a2c9cc8e801d4d967efed5e039df17c320443d9",
			seenIn: "unreleased d41c3c5",
		},
		{
			fingerprint: "681dfb7ef3345a69893e89b234bbb98e0a69fe37e86aa942d8b8c16a173ff8ee",
			seenIn: "unreleased 0831d94",
		},
		{
			fingerprint: "41fd066eac8d3249af5a1c935621d991d959dbe81843e4492754f9ba80527ae2",
			seenIn: "unreleased bbc3c40",
		},
		{
			fingerprint: "b24d4092424cca080aee987b2ac9bff0891b828692360dea5bcfc2df91ff70a7",
			seenIn: "unreleased 24826d4 (\"card\" wording)",
		},
		{
			fingerprint: "4928cebf581bd94c5f49ddfbceae88eda1eec4fc323060e5da094af88c7b0ab7",
			seenIn: "v0.21.1 and earlier (7ca7d03, before the sprint layout)",
		},
	],
	config: [
		{
			fingerprint: "c5108dbe594ec4b2b1f7934c9ee1cf6ced4d9a47d126f5d23951a6b15cb37c48",
			seenIn: "unreleased c0c7fa1 (literal <BRAIN_PATH> marks the unwired slot)",
		},
		{
			fingerprint: "f37a7d89cb47e6c9574e7e9cdea07d978a81c4ae1bbf4c656c035e2d9ecba2d4",
			seenIn: "unreleased d064d37",
		},
		{
			fingerprint: "a5eda127c05487ec925e7a5c5f23b7027e5366b1f1d65cab8e1de896ede63d83",
			seenIn: "v0.5.3–v0.9.0 (effb254, 91ebd58)",
		},
		{
			fingerprint: "2e8ce5b7c0169489242db946d186701e984cecd6313074095207e1bfe1db8e24",
			seenIn: "unreleased d41c3c5",
		},
		{
			fingerprint: "0765b0e403b52186c790f97e92ea5b39d675ad38484ab0d35af35428b2921e4d",
			seenIn: "unreleased 0831d94",
		},
		{
			fingerprint: "cee72c09b0a554c1431390311a434ecf8c3c94f6520d2f44f0efcaf039b714c5",
			seenIn: "v0.10.0",
		},
		{
			fingerprint: "52ce53ec34950de0ecb168f7b3cbd5975b081a27f9fe0ace45c3a2831d860e96",
			seenIn: "v0.14.0 and earlier (npx fallback and pin offers)",
		},
		{
			fingerprint: "c9f83160559ff1bbdc850fa9f4090a15a10d4344f348e9d4c5b1fd3d7b9ebf6b",
			seenIn: "v0.15.0–v0.17.1 (10d12c5)",
		},
		{
			fingerprint: "7d9c48d24340785159c1ffc7ff84115ac1cb576c8792d7433a0c0b4c03926d74",
			seenIn: "v0.21.1 and earlier (7ca7d03, before the sprint layout)",
		},
		{
			fingerprint: "7e4c31a238b5073e874b8b5c8950488519ab6e8f68964740d119818727330ad1",
			seenIn: "v0.24.0 and earlier (names the retired /aide:brain config command)",
		},
	],
	"update-playbook": [
		{
			fingerprint: "e2f18e8c574b50e7798db37ff2bba9a692e34ca1ecd97c1f6398480eff2403ff",
			seenIn: "unreleased c0c7fa1–effb254",
		},
	],
	"kanban-index": [
		{
			fingerprint: "15f06d709bde72c8ee9a1b72edd6e801de3f38b14f9bdeae43cec97ce7e5f527",
			seenIn: "unreleased 0831d94–bbc3c40",
		},
		{
			fingerprint: "44ec6da0282c586b76297338a609fed95b2e4508a2564a0c288d1ae2f4c05b2d",
			seenIn: "unreleased 24826d4 (\"card\" wording)",
		},
		{
			fingerprint: "17dbab1c27043372a7c3f04b4a9fdf06542e41b61a44a80db1c4e3b63b0a37e7",
			seenIn: "82cab85 through v0.13.0 (before the never-truncate slug rule)",
		},
		{
			fingerprint: "3a720167b7b022894969a1306e8d9036f3e3387581c8154bc13f28d35769efeb",
			seenIn: "v0.21.1 and earlier (7ca7d03, before the sprint layout)",
		},
		{
			fingerprint: "39f055c16d7afbbc1c57c7dc91a960c585ef63e6f2507a3868423b2f1c55c532",
			seenIn: "v0.23.0 (ad37132, sprints named after dates)",
		},
	],
	"kanban-create": [
		{
			fingerprint: "9b6c5503253926d50d30133ab0dc717ef8ac09570fd744a8a918de6437233a76",
			seenIn: "unreleased 0831d94–bbc3c40",
		},
		{
			fingerprint: "17f7d901d052c6c6eec439bc2756222a5cc58b14a8b29a456442a51e429fd0f0",
			seenIn: "unreleased 24826d4 (\"card\" wording)",
		},
		{
			fingerprint: "158625ff36d4a3d92e00952aa9b10ffbc92f11be1bf00e81aa5d5de12406f6b2",
			seenIn: "v0.21.1 and earlier (7ca7d03, before the sprint layout)",
		},
	],
	"kanban-work": [
		{
			fingerprint: "23582e6aa8efaeb200435d8e41353001a83690148f2c775f7f7eb42ddb8d9f13",
			seenIn: "unreleased 0831d94–bbc3c40",
		},
		{
			fingerprint: "871d4600849539076d5b05dce79c4f99e8b433c6097c9cc8195fa3c54a193813",
			seenIn: "unreleased 24826d4 (\"card\" wording)",
		},
		{
			fingerprint: "71ae9f8ffed17fc9ab9e81ea8978dbf14d003c21ad8c114ea3596fd9d90bc9a7",
			seenIn: "v0.21.1 and earlier (7ca7d03, before the sprint layout)",
		},
	],
	"kanban-manage": [
		{
			fingerprint: "ff0c843fe5d32e644c5f4a349ba6240db2eeeacb595a22f2a530e80d31950ff0",
			seenIn: "unreleased 0831d94–bbc3c40",
		},
		{
			fingerprint: "1f070236a6af4b4ab6f2da2e1babd609cda9d2db54033e70e345e794d2ef0539",
			seenIn: "unreleased 24826d4 (\"card\" wording)",
		},
		{
			fingerprint: "f74b371a13170e53f1cbddd6e1f66effc13054ca2f77894ea32adeb2a73fe2d1",
			seenIn: "v0.21.1 and earlier (7ca7d03, before the sprint layout)",
		},
		{
			fingerprint: "c9496c29aa4745c462cdf199d9dd9e8907f82c5eb1c57c38490c24908792f842",
			seenIn: "v0.23.0 (ad37132, sprints named after dates)",
		},
	],
	"kanban-move": [
		{
			fingerprint: "88e8d6daa526272926adb2df25a6fa37c886b1a547ed24b3411224991a26329a",
			seenIn: "unreleased 0831d94–bbc3c40",
		},
		{
			fingerprint: "f4ba29b3595f8dbe473dd182da550dda2d75a91b2252c50d1359217435d87dfd",
			seenIn: "unreleased 24826d4 (\"card\" wording)",
		},
		{
			fingerprint: "e9aa047c93f20738e261442c6943193baae8f577ff2eec43321f3d06d4b28486",
			seenIn: "v0.21.1 and earlier (7ca7d03, before the sprint layout)",
		},
	],
	"kanban-complete": [
		{
			fingerprint: "3c4a3dc6d7dc28a4460c185e84f7b75ad5dc78e91df1f07c2ca94dfb3cfa1486",
			seenIn: "unreleased 0831d94–bbc3c40",
		},
		{
			fingerprint: "ba45d419ea52a04b4b3ce0513af01e2db09a8d5ac4d8d098d23f9ccc489f30de",
			seenIn: "unreleased 24826d4 (\"card\" wording)",
		},
		{
			fingerprint: "de2be00bba725286a08dd6cc2810375bf643ef156a8bc2cf2e4302acae77e220",
			seenIn: "v0.21.1 and earlier (7ca7d03, before the sprint layout)",
		},
	],
	"kanban-stash": [
		{
			fingerprint: "4bf93a47964d06478b4f45b3b92925caf4f44f5b5627b82d4b8d90735adef927",
			seenIn: "unreleased 0831d94–bbc3c40",
		},
		{
			fingerprint: "e8c25a8952eadd6bbdbba014184912d0b296839fcedab9f22281906ef043e181",
			seenIn: "unreleased 24826d4 (\"card\" wording)",
		},
		{
			fingerprint: "59ad3428ca531123e3459859e7905b7481858bd9407a670c8fa6709fa56c5727",
			seenIn: "v0.21.1 and earlier (7ca7d03, before the sprint layout)",
		},
	],
	"kanban-review": [
		{
			fingerprint: "77bdb15936c685fe0eff53945578df0f3f80f7eb4fa2c2a31157c459665f35ed",
			seenIn: "unreleased 0831d94–bbc3c40",
		},
		{
			fingerprint: "53a94eba8d2e50396b1f621bcf332119e78425bed7ea28bc3f1bc6a247f5af5b",
			seenIn: "unreleased 24826d4 (\"card\" wording)",
		},
	],
	"kanban-plan-sprint": [
		{
			fingerprint: "2187901fb7c4702d52f9e08eaac496788b92f8febf01bf533397557a86c8402c",
			seenIn: "v0.23.0 (ad37132, sprints named after dates)",
		},
	],
};

export default outdatedTemplateSections;
