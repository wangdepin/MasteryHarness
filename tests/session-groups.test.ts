/**
 * The sidebar's pin / archive grouping (2026-10; folders, 2026-11): pure, so
 * every rule is pinned here without rendering — Pinned ignores the kind
 * filter, pinned and archived sessions stay out of the folder tree, a query
 * hands every session (archived included) to the tree, and the optimistic
 * state patch matches what the server stores.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupSessions, withChatState } from "../components/session-groups.ts";
import type { ChatListItem } from "../src/core/index.ts";

function item(id: string, overrides: Partial<ChatListItem> = {}): ChatListItem {
	return {
		id,
		title: id,
		kind: "teach",
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-02T00:00:00.000Z",
		messageCount: 4,
		phase: "probe",
		pendingQuestion: false,
		progress: null,
		pendingProblem: false,
		busy: false,
		compacting: false,
		...overrides,
	};
}

const ids = (list: readonly ChatListItem[]) => list.map((c) => c.id);
const PIN = "2026-02-01T00:00:00.000Z";

const chats = [
	item("alpha", { pinnedAt: PIN }),
	item("beta", { kind: "practice", pinnedAt: PIN }),
	item("gamma"),
	item("delta", { kind: "practice" }),
	item("epsilon", { archivedAt: PIN }),
	item("zeta", { kind: "practice", archivedAt: PIN }),
];

describe("groupSessions — no query", () => {
	it("splits into pinned, the tree's sessions and archived, keeping the snapshot order inside each", () => {
		const g = groupSessions(chats, "", "all");
		assert.deepEqual(ids(g.pinned), ["alpha", "beta"]);
		assert.deepEqual(ids(g.tree), ["gamma", "delta"]);
		assert.deepEqual(ids(g.archived), ["epsilon", "zeta"]);
		assert.equal(g.searching, false);
	});

	it("Pinned ignores the kind filter; archived obeys it, and the tree filters its own sessions", () => {
		const g = groupSessions(chats, "", "teach");
		assert.deepEqual(ids(g.pinned), ["alpha", "beta"], "the practice pin stays visible under Teaching");
		assert.deepEqual(ids(g.tree), ["gamma", "delta"], "the tree needs every session to know which folders are occupied");
		assert.deepEqual(ids(g.archived), ["epsilon"]);
	});

	it("a record carrying both timestamps counts as archived, never twice", () => {
		const g = groupSessions([item("both", { pinnedAt: PIN, archivedAt: PIN })], "", "all");
		assert.deepEqual(ids(g.pinned), []);
		assert.deepEqual(ids(g.tree), []);
		assert.deepEqual(ids(g.archived), ["both"]);
	});

	it("no sessions at all gives empty groups", () => {
		const g = groupSessions([], "", "all");
		assert.deepEqual([g.pinned, g.tree, g.archived], [[], [], []]);
	});
});

describe("groupSessions — with a query", () => {
	it("hands pinned, unpinned and archived sessions to the tree together", () => {
		const g = groupSessions(chats, "l", "practice");
		assert.equal(g.searching, true);
		assert.deepEqual(g.pinned, []);
		assert.deepEqual(g.archived, []);
		assert.deepEqual(ids(g.tree), ids(chats), "the tree scores and filters them");
	});

	it("a query of spaces is no query", () => {
		assert.equal(groupSessions(chats, "   ", "all").searching, false);
	});
});

describe("withChatState", () => {
	const now = "2026-03-01T00:00:00.000Z";

	it("mirrors the store: one timestamp at most", () => {
		const base = item("x", { pinnedAt: PIN });
		const archived = withChatState(base, "archived", now);
		assert.equal(archived.archivedAt, now);
		assert.equal(archived.pinnedAt, undefined);

		const pinned = withChatState(archived, "pinned", now);
		assert.equal(pinned.pinnedAt, now);
		assert.equal(pinned.archivedAt, undefined);

		const normal = withChatState(pinned, "normal", now);
		assert.equal("pinnedAt" in normal, false);
		assert.equal("archivedAt" in normal, false);
	});

	it("leaves updatedAt and every other field alone", () => {
		const base = item("y", { progress: { done: 1, total: 3 } });
		const moved = withChatState(base, "pinned", now);
		assert.equal(moved.updatedAt, base.updatedAt);
		assert.deepEqual(moved.progress, base.progress);
	});
});
