/**
 * The sidebar's session groups (pin / archive, 2026-10; folders, 2026-11).
 * Pure: the poll snapshot, the search query and the kind filter in; which
 * sessions each part of the list shows out.
 *
 *   no query   Pinned (ignores the kind filter), the folder tree's sessions
 *              (neither pinned nor archived), and the Archived group.
 *   query      every session goes to the tree, pinned and archived included:
 *              the tree ranks the matches, and archived rows carry a label.
 *
 * The tree applies the kind filter itself (buildSessionTree's `include`),
 * since the filter also decides which folders show.
 */
import type { ChatListItem, ChatState } from "@/src/core";

export type SessionKindFilter = "teach" | "all" | "practice";

export interface SessionGroups {
	pinned: ChatListItem[];
	/** The sessions the folder tree is built from, before its kind filter. */
	tree: ChatListItem[];
	archived: ChatListItem[];
	/** A query is active: every session is in `tree`. */
	searching: boolean;
}

const kindOf = (c: ChatListItem) => c.kind ?? "teach";

export function groupSessions(chats: readonly ChatListItem[], query: string, kindFilter: SessionKindFilter): SessionGroups {
	if (query.trim()) return { pinned: [], tree: [...chats], archived: [], searching: true };

	const byKind = (c: ChatListItem) => kindFilter === "all" || kindOf(c) === kindFilter;
	return {
		pinned: chats.filter((c) => c.pinnedAt && !c.archivedAt),
		tree: chats.filter((c) => !c.pinnedAt && !c.archivedAt),
		archived: chats.filter((c) => c.archivedAt).filter(byKind),
		searching: false,
	};
}

/** A chat after a move to `state`, as the server will store it — for the
 *  optimistic patch of the poll snapshot. Exclusive: one timestamp at most. */
export function withChatState(chat: ChatListItem, state: ChatState, now = new Date().toISOString()): ChatListItem {
	const { pinnedAt: _pinned, archivedAt: _archived, ...rest } = chat;
	return { ...rest, ...(state === "pinned" ? { pinnedAt: now } : {}), ...(state === "archived" ? { archivedAt: now } : {}) };
}
