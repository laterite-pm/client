// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { QueryValue } from "./body";

export type QueryFilterOperator =
	| "equal"
	| "not_equal"
	| "greater_than"
	| "less_than"
	| "greater_than_or_equal"
	| "less_than_or_equal"
	| "like"
	| "ilike"
	| "in"
	| "not_in"
	| "is_null"
	| "is_not_null"
	| "between";

type ValueKey = "string" | "integer" | "float" | "bool" | "timestamp";

export interface FilterOperand {
	/** A literal value (e.g., "active", 42) */
	value?: { [K in ValueKey]?: QueryValue };

	/** A column reference (e.g., { column: "status", table?: "users" }) */
	column?: {
		table?: string;
		column: string;
	};
}

// TODO include float
function determineType(value: QueryValue): ValueKey {
	if (typeof value === "number") return "integer";
	if (typeof value === "boolean") return "bool";
	if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) return "timestamp";

	return "string";
}

export class QueryFilter {
	column: string;
	table?: string;
	operator: QueryFilterOperator;
	values?: FilterOperand[];

	constructor(column: string, table?: string) {
		this.column = column;
		this.table = table;
		this.operator = "equal";
		this.values = undefined;
	}

	/**
	 * Creates a filter operand from a value.
	 * @private
	 */
	private fromValue(value: QueryValue): FilterOperand {
		return { value: { [determineType(value)]: value } };
	}

	/**
	 * Creates a filter operand from a column name.
	 * @private
	 */
	private fromColumn(column: string, table?: string): FilterOperand {
		return { column: { table, column } };
	}

	/**
	 * Creates an equality filter (=).
	 * @param value - The value to compare against.
	 * @returns The QueryFilter instance.
	 */
	eq(value: QueryValue): this {
		this.operator = "equal";
		this.values = [this.fromValue(value)];
		return this;
	}

	/**
	 * Creates an equality filter comparing two columns (=).
	 * @param column - The column name to compare against.
	 * @param table - Optional table name for disambiguation.
	 * @returns The QueryFilter instance.
	 */
	eqCol(column: string, table?: string): this {
		this.operator = "equal";
		this.values = [this.fromColumn(column, table)];
		return this;
	}

	/**
	 * Creates a not-equal filter (!=).
	 * @param value - The value to compare against.
	 * @returns The QueryFilter instance.
	 */
	ne(value: QueryValue): this {
		this.operator = "not_equal";
		this.values = [this.fromValue(value)];
		return this;
	}

	/**
	 * Creates a not-equal filter comparing two columns (!=).
	 * @param column - The column name to compare against.
	 * @param table - Optional table name for disambiguation.
	 * @returns The QueryFilter instance.
	 */
	neCol(column: string, table?: string): this {
		this.operator = "not_equal";
		this.values = [this.fromColumn(column, table)];
		return this;
	}

	/**
	 * Creates a greater-than filter (>).
	 * @param value - The value to compare against.
	 * @returns The QueryFilter instance.
	 */
	gt(value: QueryValue): this {
		this.operator = "greater_than";
		this.values = [this.fromValue(value)];
		return this;
	}

	/**
	 * Creates a greater-than filter comparing two columns (>).
	 * @param column - The column name to compare against.
	 * @param table - Optional table name for disambiguation.
	 * @returns The QueryFilter instance.
	 */
	gtCol(column: string, table?: string): this {
		this.operator = "greater_than";
		this.values = [this.fromColumn(column, table)];
		return this;
	}

	/**
	 * Creates a less-than filter (<).
	 * @param value - The value to compare against.
	 * @returns The QueryFilter instance.
	 */
	lt(value: QueryValue): this {
		this.operator = "less_than";
		this.values = [this.fromValue(value)];
		return this;
	}

	/**
	 * Creates a less-than filter comparing two columns (<).
	 * @param column - The column name to compare against.
	 * @param table - Optional table name for disambiguation.
	 * @returns The QueryFilter instance.
	 */
	ltCol(column: string, table?: string): this {
		this.operator = "less_than";
		this.values = [this.fromColumn(column, table)];
		return this;
	}

	/**
	 * Creates a greater-than-or-equal filter (>=).
	 * @param value - The value to compare against.
	 * @returns The QueryFilter instance.
	 */
	gte(value: QueryValue): this {
		this.operator = "greater_than_or_equal";
		this.values = [this.fromValue(value)];
		return this;
	}

	/**
	 * Creates a greater-than-or-equal filter comparing two columns (>=).
	 * @param column - The column name to compare against.
	 * @param table - Optional table name for disambiguation.
	 * @returns The QueryFilter instance.
	 */
	gteCol(column: string, table?: string): this {
		this.operator = "greater_than_or_equal";
		this.values = [this.fromColumn(column, table)];
		return this;
	}

	/**
	 * Creates a less-than-or-equal filter (<=).
	 * @param value - The value to compare against.
	 * @returns The QueryFilter instance.
	 */
	lte(value: QueryValue): this {
		this.operator = "less_than_or_equal";
		this.values = [this.fromValue(value)];
		return this;
	}

	/**
	 * Creates a less-than-or-equal filter comparing two columns (<=).
	 * @param column - The column name to compare against.
	 * @param table - Optional table name for disambiguation.
	 * @returns The QueryFilter instance.
	 */
	lteCol(column: string, table?: string): this {
		this.operator = "less_than_or_equal";
		this.values = [this.fromColumn(column, table)];
		return this;
	}

	/**
	 * Creates a LIKE pattern matching filter (case-sensitive).
	 * @param pattern - The pattern to match (e.g., "%text%").
	 * @returns The QueryFilter instance.
	 */
	like(pattern: string): this {
		this.operator = "like";
		this.values = [this.fromValue(pattern)];
		return this;
	}

	/**
	 * Creates a LIKE filter comparing a column to another column.
	 * @param column - The column name to compare against.
	 * @param table - Optional table name for disambiguation.
	 * @returns The QueryFilter instance.
	 */
	likeCol(column: string, table?: string): this {
		this.operator = "like";
		this.values = [this.fromColumn(column, table)];
		return this;
	}

	/**
	 * Creates an ILIKE pattern matching filter (case-insensitive).
	 * @param pattern - The pattern to match (e.g., "%text%").
	 * @returns The QueryFilter instance.
	 */
	ilike(pattern: string): this {
		this.operator = "ilike";
		this.values = [this.fromValue(pattern)];
		return this;
	}

	/**
	 * Creates an ILIKE filter comparing a column to another column.
	 * @param column - The column name to compare against.
	 * @param table - Optional table name for disambiguation.
	 * @returns The QueryFilter instance.
	 */
	ilikeCol(column: string, table?: string): this {
		this.operator = "ilike";
		this.values = [this.fromColumn(column, table)];
		return this;
	}

	/**
	 * Creates an IN filter for multiple values.
	 * @param values - An array of values to match against.
	 * @returns The QueryFilter instance.
	 */
	in(values: QueryValue[]): this {
		this.operator = "in";
		this.values = values.map((v) => this.fromValue(v));
		return this;
	}

	/**
	 * Creates an IN filter comparing a column to multiple columns.
	 * @param columns - An array of column names to compare against.
	 * @param tables - Optional array of table names for disambiguation (parallel to columns).
	 * @returns The QueryFilter instance.
	 */
	inCols(columns: string[], tables?: string[]): this {
		this.operator = "in";
		this.values = columns.map((col, i) => this.fromColumn(col, tables?.[i]));
		return this;
	}

	/**
	 * Creates a NOT IN filter for multiple values.
	 * @param values - An array of values to exclude.
	 * @returns The QueryFilter instance.
	 */
	notIn(values: QueryValue[]): this {
		this.operator = "not_in";
		this.values = values.map((v) => this.fromValue(v));
		return this;
	}

	/**
	 * Creates a NOT IN filter comparing a column to multiple columns.
	 * @param columns - An array of column names to compare against.
	 * @param tables - Optional array of table names for disambiguation (parallel to columns).
	 * @returns The QueryFilter instance.
	 */
	notInCols(columns: string[], tables?: string[]): this {
		this.operator = "not_in";
		this.values = columns.map((col, i) => this.fromColumn(col, tables?.[i]));
		return this;
	}

	/**
	 * Creates an IS NULL filter.
	 * @returns The QueryFilter instance.
	 */
	isNull(): this {
		this.operator = "is_null";
		this.values = [];
		return this;
	}

	/**
	 * Creates an IS NOT NULL filter.
	 * @returns The QueryFilter instance.
	 */
	isNotNull(): this {
		this.operator = "is_not_null";
		this.values = [];
		return this;
	}

	/**
	 * Creates a BETWEEN filter for two values.
	 * @param min - The minimum value.
	 * @param max - The maximum value.
	 * @returns The QueryFilter instance.
	 */
	between(min: QueryValue, max: QueryValue): this {
		this.operator = "between";
		this.values = [this.fromValue(min), this.fromValue(max)];
		return this;
	}

	/**
	 * Creates a BETWEEN filter comparing a column to two other columns.
	 * @param minColumn - The minimum column name.
	 * @param maxColumn - The maximum column name.
	 * @param minTable - Optional table name for min column.
	 * @param maxTable - Optional table name for max column.
	 * @returns The QueryFilter instance.
	 */
	betweenCols(minColumn: string, maxColumn: string, minTable?: string, maxTable?: string): this {
		this.operator = "between";
		this.values = [this.fromColumn(minColumn, minTable), this.fromColumn(maxColumn, maxTable)];
		return this;
	}
}

/**
 * Creates a filter builder for a column.
 * This is the main entry point for creating filters.
 *
 * @param column - The column name to filter on.
 * @param table - Optional table name for the column.
 * @returns A new QueryFilter instance.
 *
 * @example
 * // Simple equality filter
 * col("status").eq("active")
 *
 * @example
 * // With table prefix for joins
 * col("id", "users").eq(42)
 *
 * @example
 * // Comparison filters
 * col("age").gt(18)
 * col("created_at").lt(Date.now())
 *
 * @example
 * // Pattern matching
 * col("email").like("%@example.com")
 * col("name").ilike("%john%")
 *
 * @example
 * // NULL checks
 * col("deleted_at").isNull()
 * col("email").isNotNull()
 *
 * @example
 * // IN clause
 * col("status").in(["active", "pending"])
 * col("id").notIn([1, 2, 3])
 *
 * @example
 * // Column comparison
 * col("price").eqCol("retail_price")
 * col("a.end_date").on("table_a").ltCol("b.start_date", "table_b")
 *
 * @example
 * // BETWEEN with columns
 * col("value").betweenCols("min_column", "max_column")
 */
export function col(column: string, table?: string): QueryFilter {
	return new QueryFilter(column, table);
}

export type LogicalOperator = "and" | "or";
export type QueryFilterGroup = {
	operator: LogicalOperator;
	filters: QueryFilter[];
};

/**
 * Creates a filter group with AND logic.
 * Multiple filters are combined with AND by default, but this function
 * can be used for explicit grouping.
 *
 * @param filters - An array of filters to combine with AND.
 * @returns The array of filters (for documentation purposes).
 */
export function and(...filters: QueryFilter[]): QueryFilterGroup {
	return {
		operator: "and",
		filters
	};
}

/**
 * Creates a filter group with OR logic.
 *
 * @param filters - An array of filters.
 * @returns The array of filters.
 */
export function or(...filters: QueryFilter[]): QueryFilterGroup {
	return {
		operator: "or",
		filters
	};
}
