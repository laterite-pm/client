// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import type { JSX } from "react";
import { fetchSingle } from "@fetch";
import { AuthContext, useAuth } from "@auth";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { LexicalTypeaheadMenuPlugin, MenuOption, MenuTextMatch } from "@lexical/react/LexicalTypeaheadMenuPlugin";
import { TextNode } from "lexical";
import { useCallback, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import { createMentionNode } from "./node";
import { Command, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

import { useQuery } from "@tanstack/react-query";
import { UserAvatarRaw } from "@/components/ui/avatar";
import type { User } from "@/lib/common/server/entity-types";
import type { RowWithMeta } from "@/lib/common/server/fetch";

// Matches "@" followed by a name. Names may contain joins like "Mr. Smith", "Josh Duck" or "Salier-Hellendag".
const PUNCTUATION = "\\.,\\+\\*\\?\\$\\@\\|#{}\\(\\)\\^\\-\\[\\]\\\\/!%'\"~=<>_:;";
const NAME_CHAR = "[^@" + PUNCTUATION + "\\s]";
const NAME_JOIN = "(?:\\.[ |$]| |[" + PUNCTUATION + "]|)";
const MENTION_REGEX = new RegExp("(^|\\s|\\()(@((?:" + NAME_CHAR + NAME_JOIN + "){0,75}))$");

function checkForAtSignMentions(text: string): MenuTextMatch | null {
	const match = MENTION_REGEX.exec(text);
	if (!match || match[3].length === 0) return null;

	// match[1] is the whitespace or "(" before the "@", which is not part of the mention.
	return {
		leadOffset: match.index + match[1].length,
		matchingString: match[3],
		replaceableString: match[2]
	};
}

class MentionTypeaheadOption extends MenuOption {
	user_id: string;
	first_name: string;
	last_name: string;

	constructor(user_id: string, first_name: string, last_name: string) {
		super(user_id);
		this.user_id = user_id;
		this.first_name = first_name;
		this.last_name = last_name;
	}
}

const fetchUsers = async (search: string | null, authContext: AuthContext) => {
	if (!search) return null;

	return await fetchSingle<RowWithMeta<User>>(
		{
			method: "GET",
			url: "/users",
			params: {
				search,
				columns: ["first_name", "last_name", "user_id"]
			}
		},
		authContext
	);
};

export type MentionableUser = Pick<User, "user_id" | "first_name" | "last_name">;

interface MentionsPluginProps {
	/** When set, mentions only suggest users from this list instead of searching all server users. */
	users?: MentionableUser[];
}

export default function MentionsPlugin({ users: mentionableUsers }: MentionsPluginProps): JSX.Element | null {
	const [editor] = useLexicalComposerContext();
	const auth = useAuth();
	const [queryString, setQueryString] = useState<string | null>(null);
	const [open, setOpen] = useState(false);

	const { data: fetchedUsers } = useQuery({
		queryKey: ["users", "select", queryString],
		queryFn: async () => {
			const result = await fetchUsers(queryString, auth);
			if (!result) return [];
			return result.data.map((y) => new MentionTypeaheadOption(y.user_id, y.first_name, y.last_name));
		},
		enabled: open && mentionableUsers === undefined
	});

	const users = useMemo(() => {
		if (mentionableUsers === undefined) return fetchedUsers ?? [];

		const search = (queryString ?? "").toLowerCase();
		return mentionableUsers
			.filter((user) => `${user.first_name} ${user.last_name}`.toLowerCase().includes(search))
			.map((user) => new MentionTypeaheadOption(user.user_id, user.first_name, user.last_name));
	}, [mentionableUsers, fetchedUsers, queryString]);

	const onSelectOption = useCallback(
		(selectedOption: MentionTypeaheadOption, nodeToReplace: TextNode | null, closeMenu: () => void) => {
			editor.update(() => {
				const mentionNode = createMentionNode(selectedOption.first_name, selectedOption.user_id);
				if (nodeToReplace) {
					nodeToReplace.replace(mentionNode);
					// Select the next sibling (position cursor after mention)
					const nextSibling = mentionNode.getNextSibling();
					if (nextSibling) {
						nextSibling.selectStart();
					} else {
						// If no next sibling, insert a space and select it
						const textNode = new TextNode(" ");
						mentionNode.insertAfter(textNode);
						textNode.select();
					}
				}
				closeMenu();
			});
		},
		[editor]
	);

	return (
		<LexicalTypeaheadMenuPlugin<MentionTypeaheadOption>
			onQueryChange={setQueryString}
			onSelectOption={onSelectOption}
			triggerFn={checkForAtSignMentions}
			onOpen={() => setOpen(true)}
			onClose={() => setOpen(false)}
			options={users}
			menuRenderFn={(anchorElementRef, { selectedIndex, selectOptionAndCleanUp, setHighlightedIndex }) => {
				// Lexical positions the anchor element just below the caret line. The list is at most ~300px tall,
				// so open upwards when that does not fit below the caret and there is more room above.
				if (!anchorElementRef.current || users.length === 0) return null;

				const anchorRect = anchorElementRef.current.getBoundingClientRect();
				const spaceBelow = window.innerHeight - anchorRect.bottom;
				const openUpwards = spaceBelow < 300 && anchorRect.top > spaceBelow;
				const overflowsRight = anchorRect.left + 224 > window.innerWidth;

				// Portalled into Lexical's anchor on document.body, otherwise the editor's scroll container clips the menu.
				// The zero-height wrapper stops Lexical from measuring the menu and flipping it on top of our own flip.
				return createPortal(
					<div>
						<div
							className="bg-popover text-popover-foreground ring-foreground/10 absolute z-50 flex w-56 flex-col rounded-lg p-0 text-sm shadow-md ring-1 outline-hidden"
							style={{
								...(openUpwards ? { bottom: `calc(100% + ${anchorRect.height + 6}px)` } : { top: 0 }),
								...(overflowsRight ? { right: 0 } : { left: 0 })
							}}
						>
							<Command shouldFilter={false} value={selectedIndex?.toString()} className="w-full">
								<CommandList>
									<CommandGroup>
										{users?.map((user, i) => (
											<CommandItem
												key={user.user_id}
												value={i.toString()}
												onSelect={() => {
													setHighlightedIndex(i);
													selectOptionAndCleanUp(user);
												}}
												className="flex items-center justify-between"
											>
												<div className="flex items-center gap-3">
													<UserAvatarRaw user_id={user.user_id} first_name={user.first_name} last_name={user.last_name} />
													<span className="text-sm">
														{user.first_name} {user.last_name}
													</span>
												</div>
											</CommandItem>
										))}
									</CommandGroup>
								</CommandList>
							</Command>
						</div>
					</div>,
					anchorElementRef.current
				);
			}}
		/>
	);
}
