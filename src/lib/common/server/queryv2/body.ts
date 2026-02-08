// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { QueryFilter, QueryFilterGroup } from "./filter";
import { QueryJoin } from "./join";

export type QueryValue = string | number | number | boolean;
export type QueryOrder = "asc" | "desc";

export class QueryBody {
	columns?: string[];
	joins?: QueryJoin[];
	filters?: QueryFilter[];
	filter_groups?: QueryFilterGroup[];
	limit?: number;
	offset?: number;
	order?: QueryOrder;
	collation?: string;
	order_by?: string[];

	/**
	 * Sets the columns to select from the table.
	 * @param columns - An array of column names.
	 * @returns The QueryBody instance for method chaining.
	 */
	setColumns(columns: string[]): this {
		this.columns = columns;
		return this;
	}

	/**
	 * Adds a table join to the query.
	 * @param join - The QueryJoin instance to add.
	 * @returns The QueryBody instance for method chaining.
	 */
	addJoin(join: QueryJoin): this {
		if (!this.joins) this.joins = [];
		this.joins.push(join);
		return this;
	}

	/**
	 * Adds multiple table joins to the query.
	 * @param joins - An array of QueryJoin instances to add.
	 * @returns The QueryBody instance for method chaining.
	 */
	setJoins(joins: QueryJoin[]): this {
		this.joins = joins;
		return this;
	}

	/**
	 * Adds a filter condition to the query.
	 * @param filter - The QueryFilter to add.
	 * @returns The QueryBody instance for method chaining.
	 */
	addFilter(filter: QueryFilter): this {
		if (!this.filters) this.filters = [];
		this.filters.push(filter);
		return this;
	}

	addFilterGroup(filterGroup: QueryFilterGroup) {
		if (!this.filter_groups) this.filter_groups = [];
		this.filter_groups.push(filterGroup);
		return this;
	}

	/**
	 * Adds multiple filter conditions to the query.
	 * @param filters - An array of QueryFilter instances to add.
	 * @returns The QueryBody instance for method chaining.
	 */
	setFilters(filters: QueryFilter[]): this {
		this.filters = filters;
		return this;
	}

	/**
	 * Sets the columns to order results by, in the order they are given.
	 *
	 * Rows the first column holds the same value for come back in no particular
	 * order, so a paged query needs a column after it that is unique — an id —
	 * or a tied row shows up on two pages and another on none.
	 *
	 * @param columns - The column names to order by.
	 * @returns The QueryBody instance for method chaining.
	 */
	setOrderBy(...columns: string[]): this {
		this.order_by = columns;
		return this;
	}

	/**
	 * Sets the direction to order results in.
	 * @param order - The sort order ("asc" or "desc").
	 * @returns The QueryBody instance for method chaining.
	 */
	setOrder(order: QueryOrder): this {
		if (!order) return this;

		this.order = order;
		return this;
	}

	/**
	 * Sets the collation for ORDER BY clause. It applies to the first order
	 * column, the one the rows are sorted by; the ones after it only break its
	 * ties.
	 * @param collation - The collation (e.g., "C" for case-sensitive).
	 * @returns The QueryBody instance for method chaining.
	 */
	setCollation(collation: string): this {
		this.collation = collation;
		return this;
	}

	/**
	 * Sets the maximum number of rows to return.
	 * @param limit - The maximum number of results.
	 * @returns The QueryBody instance for method chaining.
	 */
	setLimit(limit: number): this {
		this.limit = limit;
		return this;
	}

	/**
	 * Sets the number of rows to skip before returning results.
	 * @param offset - The number of rows to skip.
	 * @returns The QueryBody instance for method chaining.
	 */
	setOffset(offset: number): this {
		this.offset = offset;
		return this;
	}
}

/**
 * Creates a new query body builder.
 * @returns A new QueryBody instance.
 */
export function query(): QueryBody {
	return new QueryBody();
}

export class QueryBodySingleBuilder {
	columns?: string[];
	joins?: QueryJoin[];

	/**
	 * Sets the columns to select from the table.
	 * @param columns - An array of column names.
	 * @returns The QueryBodySingleBuilder instance for method chaining.
	 */
	setColumns(columns: string[]): this {
		this.columns = columns;
		return this;
	}

	/**
	 * Adds a table join to the query.
	 * @param join - The QueryJoin instance to add.
	 * @returns The QueryBodySingleBuilder instance for method chaining.
	 */
	addJoin(join: QueryJoin): this {
		if (!this.joins) this.joins = [];
		this.joins.push(join);
		return this;
	}

	/**
	 * Adds multiple table joins to the query.
	 * @param joins - An array of QueryJoin instances to add.
	 * @returns The QueryBodySingleBuilder instance for method chaining.
	 */
	setJoins(joins: QueryJoin[]): this {
		this.joins = joins;
		return this;
	}
}

/**
 * Creates a new single record query body builder.
 * @returns A new QueryBodySingleBuilder instance.
 */
export function querySingle(): QueryBodySingleBuilder {
	return new QueryBodySingleBuilder();
}
