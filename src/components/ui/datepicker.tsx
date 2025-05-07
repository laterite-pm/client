// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";
import type { DateRange } from "react-day-picker";
import { cn } from "@/lib/common/utils";
import { formatDate } from "@/lib/common/dates";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import type { IconName } from "lucide-react/dynamic";
import { Calendar } from "./calendar";
import { XIcon } from "lucide-react";

interface DatePickerBaseProps {
	/** When provided, this element is used as the trigger instead of the default button */
	children?: React.ReactElement;
	className?: string;
	icon?: IconName;
	iconClassName?: string;
	buttonClassName?: string;
	placeholder?: string;
	showClearButton?: boolean;
	error?: boolean;
	buttonSize?: ButtonProps["size"];
}

interface DatePickerSingleProps extends DatePickerBaseProps {
	mode?: "single";
	onSelect?: (date: Date | undefined) => void;
	defaultValue?: Date;
}

interface DatePickerRangeProps extends DatePickerBaseProps {
	mode: "range";
	onSelect?: (date: DateRange) => void;
	defaultValue?: DateRange;
}

type DatePickerProps = DatePickerSingleProps | DatePickerRangeProps;

export const DatePicker: React.FC<DatePickerProps> = (props) => {
	const { children, className, icon, iconClassName, buttonClassName, buttonSize, placeholder = "datepicker-placeholder", showClearButton = false, error } = props;

	if (props.mode === "range") {
		return (
			<DatePickerRange
				className={className}
				trigger={children}
				icon={icon}
				iconClassName={iconClassName}
				buttonClassName={buttonClassName}
				buttonSize={buttonSize}
				placeholder={placeholder}
				showClearButton={showClearButton}
				onSelect={props.onSelect}
				defaultValue={props.defaultValue}
				error={error}
			/>
		);
	}

	return (
		<DatePickerSingle
			className={className}
			trigger={children}
			icon={icon}
			iconClassName={iconClassName}
			buttonClassName={buttonClassName}
			buttonSize={buttonSize}
			placeholder={placeholder}
			showClearButton={showClearButton}
			onSelect={props.onSelect}
			defaultValue={props.defaultValue}
			error={error}
		/>
	);
};

interface DatePickerSingleInternalProps {
	trigger?: React.ReactElement;
	className?: string;
	icon?: IconName;
	iconClassName?: string;
	buttonClassName?: string;
	buttonSize?: ButtonProps["size"];
	placeholder: string;
	showClearButton?: boolean;
	onSelect?: (date: Date | undefined) => void;
	defaultValue?: Date;
	error?: boolean;
}

const DatePickerSingle: React.FC<DatePickerSingleInternalProps> = ({
	trigger,
	className,
	icon,
	iconClassName,
	buttonClassName,
	buttonSize,
	placeholder,
	showClearButton,
	onSelect,
	defaultValue,
	error
}) => {
	const { t, i18n } = useTranslation("common");
	const [date, setDate] = React.useState<Date | undefined>(defaultValue);

	const displayIcon: IconName = React.useMemo(() => {
		if (typeof icon !== "undefined") return icon;
		return date ? "calendar" : "calendar-plus";
	}, [icon, date]);

	useEffect(() => {
		if (defaultValue && defaultValue.getTime() !== date?.getTime()) {
			setDate(defaultValue);
		}
	}, [defaultValue]);

	const selectDate = (selectedDate: Date | undefined) => {
		setDate(selectedDate);
		onSelect?.(selectedDate);
	};

	const handleClearDate = (e: React.MouseEvent) => {
		e.stopPropagation();
		selectDate(undefined);
	};

	return (
		<Popover>
			{React.isValidElement(trigger) ? (
				<PopoverTrigger nativeButton={false} render={trigger} />
			) : (
				<div className={cn("relative w-fit", className)}>
					<PopoverTrigger
						render={
							<Button
								icon={displayIcon}
								variant="outline"
								size={buttonSize}
								iconClassName={cn("size-3.5", iconClassName)}
								className={cn(
									"border",
									"border-input-border bg-input hover:bg-input",
									"focus-visible:ring-primary/20 focus-visible:border-primary",
									"flex w-full items-center justify-start",
									"transition-colors",
									"focus-visible:ring-3 focus-visible:outline-hidden",
									"disabled:cursor-not-allowed disabled:opacity-50",
									!date && "text-foreground-muted border-dashed",
									showClearButton && date ? "rounded-r-none" : "",
									error && "ring-danger/20 border-danger focus-visible:ring-danger/20 focus-visible:border-danger ring-3 outline-hidden",
									buttonClassName
								)}
							/>
						}
					>
						{date ? formatDate(date.toISOString(), undefined, { language: i18n.language }) : <span>{t(placeholder)}</span>}
					</PopoverTrigger>
					{showClearButton && date && (
						<Button
							variant="outline"
							size="icon"
							className="border-input-border bg-input hover:bg-danger/70 hover:text-accent absolute top-0 left-full h-full w-auto rounded-l-none border-l-0 px-1"
							onClick={handleClearDate}
						>
							<span className="sr-only">{t("clear-date")}</span>
							<XIcon size={16} />
						</Button>
					)}
				</div>
			)}
			<PopoverContent className="w-auto p-0" align="start">
				<Calendar mode="single" defaultMonth={date} selected={date} onSelect={selectDate} />
			</PopoverContent>
		</Popover>
	);
};

interface DatePickerRangeInternalProps {
	trigger?: React.ReactElement;
	className?: string;
	icon?: IconName;
	iconClassName?: string;
	buttonClassName?: string;
	buttonSize?: ButtonProps["size"];
	placeholder: string;
	showClearButton?: boolean;
	onSelect?: (date: DateRange) => void;
	defaultValue?: DateRange;
	error?: boolean;
}

const DatePickerRange: React.FC<DatePickerRangeInternalProps> = ({
	trigger,
	className,
	icon,
	iconClassName,
	buttonClassName,
	buttonSize,
	placeholder,
	showClearButton,
	onSelect,
	defaultValue,
	error
}) => {
	const { t, i18n } = useTranslation("common");
	const [date, setDate] = React.useState<DateRange | undefined>(
		defaultValue ?? {
			from: undefined,
			to: undefined
		}
	);

	const displayIcon: IconName = React.useMemo(() => {
		if (typeof icon !== "undefined") return icon;

		if (typeof date === "undefined" || (typeof date.from === "undefined" && typeof date.to === "undefined")) return "calendar-plus";
		return "calendar";
	}, [icon, date]);

	useEffect(() => {
		if (defaultValue && (defaultValue.from !== date?.from || defaultValue.to !== date?.to)) {
			setDate(defaultValue);
		}
	}, [defaultValue]);

	const selectDate = (selectedDate: DateRange | undefined) => {
		setDate(selectedDate);
		onSelect?.(
			selectedDate ?? {
				from: undefined,
				to: undefined
			}
		);
	};

	const handleClearDate = (e: React.MouseEvent) => {
		e.stopPropagation();
		selectDate({
			from: undefined,
			to: undefined
		});
	};

	return (
		<Popover>
			{React.isValidElement(trigger) ? (
				<PopoverTrigger nativeButton={false} render={trigger} />
			) : (
				<div className={cn("relative w-fit", className)}>
					<PopoverTrigger
						render={
							<Button
								icon={displayIcon}
								variant="outline"
								size={buttonSize}
								iconClassName={cn("size-3.5", iconClassName)}
								className={cn(
									"border",
									"border-input-border bg-input hover:bg-input",
									"focus-visible:ring-primary/20 focus-visible:border-primary",
									"flex w-full items-center justify-start",
									"transition-colors",
									"focus-visible:ring-3 focus-visible:outline-hidden",
									"disabled:cursor-not-allowed disabled:opacity-50",
									!date?.from && "text-foreground-muted border-dashed",
									showClearButton && date?.from ? "rounded-r-none" : "",
									error && "ring-danger/20 border-danger focus-visible:ring-danger/20 focus-visible:border-danger ring-3 outline-hidden",
									buttonClassName
								)}
							/>
						}
					>
						{date?.from ? formatDate(date.from.toISOString(), date.to?.toISOString(), { language: i18n.language }) : <span>{t(placeholder)}</span>}
					</PopoverTrigger>
					{showClearButton && date?.from && (
						<Button
							variant="outline"
							size="icon"
							className="border-input-border bg-input hover:bg-danger/70 hover:text-accent absolute top-0 left-full h-full w-auto rounded-l-none border-l-0 px-1"
							onClick={handleClearDate}
						>
							<span className="sr-only">{t("clear-date")}</span>
							<XIcon size={16} />
						</Button>
					)}
				</div>
			)}

			<PopoverContent className="w-auto p-0" align="start">
				<Calendar mode="range" defaultMonth={date?.from} selected={date} onSelect={selectDate} numberOfMonths={2} />
			</PopoverContent>
		</Popover>
	);
};
