// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useState, forwardRef } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Search } from "lucide-react";

import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

interface SearchBarProps {
	className?: string;
	onSearch?: (term: string) => void;
	placeholder?: string;
	debounceDelay?: number;
	loading?: boolean;
	defaultValue?: string;
	containerClassName?: string;
}

const SearchBar = forwardRef<HTMLInputElement, SearchBarProps>(
	({ className, containerClassName, onSearch, placeholder, debounceDelay = 300, loading = false, defaultValue }, ref) => {
		const { t } = useTranslation("common");

		const [term, setTerm] = useState(defaultValue ?? "");
		const [debouncedTerm, setDebouncedTerm] = useState(term);

		// Update 'term' value after specified amount of milliseconds from the last update of 'debouncedTerm'
		useEffect(() => {
			const timer = setTimeout(() => {
				if (debouncedTerm !== term && !(debouncedTerm.length === 0 && term.length === 0)) setTerm(debouncedTerm);
			}, debounceDelay);
			return () => clearTimeout(timer);
		}, [debouncedTerm, debounceDelay, term]);

		useEffect(() => {
			onSearch?.(term);
		}, [term, onSearch]);

		return (
			<InputGroup className={containerClassName}>
				<InputGroupInput
					type="search"
					ref={ref}
					value={debouncedTerm}
					onChange={(e) => setDebouncedTerm(e.target.value)}
					className={className}
					placeholder={placeholder ?? t("searchbar-placeholder")}
				/>
				<InputGroupAddon>
					<Search />
				</InputGroupAddon>

				<InputGroupAddon align="inline-end" className="w-8">
					<Loader2 size={18} className={loading ? "animate-spin" : "invisible"} />
				</InputGroupAddon>
			</InputGroup>
		);
	}
);

SearchBar.displayName = "SearchBar";

export default SearchBar;
