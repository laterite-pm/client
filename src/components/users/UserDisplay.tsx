// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { cn } from "@/lib/common/utils";
import { useUsers } from "@/context/users";
import { useEffect, useState } from "react";
import { User } from "@/lib/common/server/entity-types";
import { UserHoverCard } from "@/components/ui/avatar";

interface UserDisplayProps {
	userId: string;
	className?: string;
	showLastName?: boolean;
	fallbackText?: string;
	loadingText?: string;
	errorText?: string;
}

/**
 * Displays a user's name by ID with caching.
 * @param userId - The user ID to display
 * @param className - Optional CSS classes
 * @param fallbackText - Text to show when no user is found
 * @param loadingText - Text to show while loading
 */
export function UserDisplay({
	userId,
	className,
	showLastName = false,
	fallbackText = "Unknown User",
	loadingText = "Loading...",
}: UserDisplayProps) {
	const { getUser } = useUsers();
	const [loading, setLoading] = useState(true);
	const [user, setUser] = useState<User | null>(null);

	useEffect(() => {
		(async function() {
			setUser(await getUser(userId));
			setLoading(false);
		})();
	}, [userId]);


	if (loading) {
		return <span className={cn("text-muted-foreground", className)}>{loadingText}</span>;
	}

	if (!user) {
		return <span className={cn("text-muted-foreground", className)}>{fallbackText}</span>;
	}

	return (
		<UserHoverCard userId={userId}>
			<span className={cn("hover:text-muted-foreground cursor-default", className)}>
				{user.first_name} {showLastName && user.last_name}
			</span>
		</UserHoverCard>
	);
}
