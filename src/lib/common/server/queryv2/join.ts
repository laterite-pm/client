// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { QueryFilter } from "./filter";

export type QueryJoinType = "left" | "left_lateral" | "inner" | "right" | "full" | "full_outer";

export class QueryJoin {
	table: string;
	from_column: string;
	to_column: string;
	join_type?: QueryJoinType;
	from_table?: string;
	to_table?: string;
	columns?: string[];
	filters: QueryFilter[];
	order_by_col?: string;
	order_dir?: "asc" | "desc";
	collation?: string;
	limit_val?: number;

	constructor(table: string, from_column: string, to_column: string) {
		this.table = table;
		this.from_column = from_column;
		this.to_column = to_column;
		this.join_type = "left";
		this.from_table = undefined;
		this.to_table = undefined;
		this.columns = undefined;
		this.filters = [];
	}

	/**
	 * Sets the join type to LEFT JOIN (default).
	 * @returns The QueryJoin instance for method chaining.
	 */
	left(): this {
		this.join_type = "left";
		return this;
	}

	/**
	 * Sets the join type to LEFT JOIN LATERAL.
	 * @returns The QueryJoin instance for method chaining.
	 */
	leftLateral(): this {
		this.join_type = "left_lateral";
		return this;
	}

	/**
	 * Sets the join type to INNER JOIN.
	 * @returns The QueryJoin instance for method chaining.
	 */
	inner(): this {
		this.join_type = "inner";
		return this;
	}

	/**
	 * Sets the join type to RIGHT JOIN.
	 * @returns The QueryJoin instance for method chaining.
	 */
	right(): this {
		this.join_type = "right";
		return this;
	}

	/**
	 * Sets the join type to FULL OUTER JOIN.
	 * @returns The QueryJoin instance for method chaining.
	 */
	full(): this {
		this.join_type = "full";
		return this;
	}

	/**
	 * Sets the join type explicitly.
	 * @param type - The join type.
	 * @returns The QueryJoin instance for method chaining.
	 */
	type(type: QueryJoinType): this {
		this.join_type = type;
		return this;
	}

	/**
	 * Specifies which table the `from_column` belongs to (defaults to base table).
	 * @param table - The table name.
	 * @returns The QueryJoin instance for method chaining.
	 */
	setFromTable(table: string): this {
		this.from_table = table;
		return this;
	}

	/**
	 * Specifies which table the `to_column` belongs to (defaults to joined table).
	 * @param table - The table name.
	 * @returns The QueryJoin instance for method chaining.
	 */
	setToTable(table: string): this {
		this.to_table = table;
		return this;
	}

	/**
	 * Sets the alias used to reference the joined table.
	 * @param alias - The joined table alias.
	 * @returns The QueryJoin instance for method chaining.
	 */
	alias(alias: string): this {
		(this as unknown as { alias: string }).alias = alias;
		return this;
	}

	/**
	 * Sets the alias used to reference the joined table.
	 * @param alias - The joined table alias.
	 * @returns The QueryJoin instance for method chaining.
	 */
	as(alias: string): this {
		(this as unknown as { alias: string }).alias = alias;
		return this;
	}

	/**
	 * Sets which columns to select from the joined table.
	 * @param columns - An array of column names.
	 * @returns The QueryJoin instance for method chaining.
	 */
	select(columns: string[]): this {
		this.columns = columns;
		return this;
	}

	/**
	 * Adds a column to select from the joined table.
	 * @param column - The column name to add.
	 * @returns The QueryJoin instance for method chaining.
	 */
	addColumn(column: string): this {
		if (!this.columns) this.columns = [];
		this.columns.push(column);
		return this;
	}

	/**
	 * Sets the columns to select from the joined table.
	 * @param columns - An array of column names.
	 * @returns The QueryJoin instance for method chaining.
	 */
	setColumns(columns: string[]): this {
		this.columns = columns;
		return this;
	}

	/**
	 * Adds a filter condition to the join (adds to ON clause).
	 * @param filter - The QueryFilter to add.
	 * @returns The QueryJoin instance for method chaining.
	 */
	addFilter(filter: QueryFilter): this {
		if (!this.filters) this.filters = [];
		this.filters.push(filter);
		return this;
	}

	/**
	 * Adds multiple filter conditions to the join.
	 * @param filters - An array of QueryFilter instances to add.
	 * @returns The QueryJoin instance for method chaining.
	 */
	setFilters(filters: QueryFilter[]): this {
		this.filters = filters;
		return this;
	}

	/**
	 * Sets the column used to order rows inside a lateral join.
	 * @param column - The column name to order by.
	 * @returns The QueryJoin instance for method chaining.
	 */
	setOrderBy(column: string): this {
		this.order_by_col = column;
		return this;
	}

	/**
	 * Sets the order direction inside a lateral join.
	 * @param order - The sort order.
	 * @returns The QueryJoin instance for method chaining.
	 */
	setOrder(order: "asc" | "desc"): this {
		this.order_dir = order;
		return this;
	}

	/**
	 * Sets the collation used to order rows inside a lateral join.
	 * @param collation - The collation name.
	 * @returns The QueryJoin instance for method chaining.
	 */
	setCollation(collation: string): this {
		this.collation = collation;
		return this;
	}

	/**
	 * Sets the maximum number of rows returned by a lateral join.
	 * @param limit - The maximum number of joined rows.
	 * @returns The QueryJoin instance for method chaining.
	 */
	setLimit(limit: number): this {
		this.limit_val = limit;
		return this;
	}
}

/**
 * Creates a LEFT JOIN builder.
 * 
 * @param table - The table to join.
	 * @param from_column - The column from the base table.
	 * @param to_column - The column from the joined table.
 * @returns A new QueryJoin instance configured as LEFT JOIN.
 * 
 * @example
 * Join.left("profiles", "user_id", "id")
 *     .select(["bio", "avatar_url"])
 */
export function leftJoin(table: string, from_column: string, to_column: string): QueryJoin {
	return new QueryJoin(table, from_column, to_column).left();
}

/**
 * Creates a LEFT JOIN LATERAL builder.
 *
 * @param table - The table to join.
 * @param from_column - The column from the base table.
 * @param to_column - The column from the joined table.
 * @returns A new QueryJoin instance configured as LEFT JOIN LATERAL.
 */
export function leftLateralJoin(table: string, from_column: string, to_column: string): QueryJoin {
	return new QueryJoin(table, from_column, to_column).leftLateral();
}

/**
 * Creates an INNER JOIN builder.
 * 
 * @param table - The table to join.
	 * @param from_column - The column from the base table.
	 * @param to_column - The column from the joined table.
 * @returns A new QueryJoin instance configured as INNER JOIN.
 * 
 * @example
 * Join.inner("profiles", "user_id", "id")
 *     .select(["bio"])
 */
export function innerJoin(table: string, from_column: string, to_column: string): QueryJoin {
	return new QueryJoin(table, from_column, to_column).inner();
}

/**
 * Creates a RIGHT JOIN builder.
 * 
 * @param table - The table to join.
	 * @param from_column - The column from the base table.
	 * @param to_column - The column from the joined table.
 * @returns A new QueryJoin instance configured as RIGHT JOIN.
 * 
 * @example
 * Join.right("profiles", "user_id", "id")
 */
export function rightJoin(table: string, from_column: string, to_column: string): QueryJoin {
	return new QueryJoin(table, from_column, to_column).right();
}

/**
 * Creates a FULL OUTER JOIN builder.
 * 
 * @param table - The table to join.
	 * @param from_column - The column from the base table.
	 * @param to_column - The column from the joined table.
 * @returns A new QueryJoin instance configured as FULL OUTER JOIN.
 * 
 * @example
 * Join.full("profiles", "user_id", "id")
 */
export function fullJoin(table: string, from_column: string, to_column: string): QueryJoin {
	return new QueryJoin(table, from_column, to_column).full();
}

/**
 * Namespace for join creation functions.
 * Provides a cleaner API similar to the Rust version.
 */
export namespace Join {
	/**
	 * Creates a LEFT JOIN builder.
	 * 
	 * @param table - The table to join.
	 * @param from_column - The column from the base table.
	 * @param to_column - The column from the joined table.
	 * @returns A new QueryJoin instance configured as LEFT JOIN.
	 */
	export function left(table: string, from_column: string, to_column: string): QueryJoin {
		return leftJoin(table, from_column, to_column);
	}

	/**
	 * Creates a LEFT JOIN LATERAL builder.
	 *
	 * @param table - The table to join.
	 * @param from_column - The column from the base table.
	 * @param to_column - The column from the joined table.
	 * @returns A new QueryJoin instance configured as LEFT JOIN LATERAL.
	 */
	export function leftLateral(table: string, from_column: string, to_column: string): QueryJoin {
		return leftLateralJoin(table, from_column, to_column);
	}

	/**
	 * Creates an INNER JOIN builder.
	 * 
	 * @param table - The table to join.
	 * @param from_column - The column from the base table.
	 * @param to_column - The column from the joined table.
	 * @returns A new QueryJoin instance configured as INNER JOIN.
	 */
	export function inner(table: string, from_column: string, to_column: string): QueryJoin {
		return innerJoin(table, from_column, to_column);
	}

	/**
	 * Creates a RIGHT JOIN builder.
	 * 
	 * @param table - The table to join.
	 * @param from_column - The column from the base table.
	 * @param to_column - The column from the joined table.
	 * @returns A new QueryJoin instance configured as RIGHT JOIN.
	 */
	export function right(table: string, from_column: string, to_column: string): QueryJoin {
		return rightJoin(table, from_column, to_column);
	}

	/**
	 * Creates a FULL OUTER JOIN builder.
	 * 
	 * @param table - The table to join.
	 * @param from_column - The column from the base table.
	 * @param to_column - The column from the joined table.
	 * @returns A new QueryJoin instance configured as FULL OUTER JOIN.
	 */
	export function full(table: string, from_column: string, to_column: string): QueryJoin {
		return fullJoin(table, from_column, to_column);
	}
}
