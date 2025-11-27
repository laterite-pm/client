// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { QueryFilterCondition, QueryFilters } from "./filter";
import { QueryTableJoin } from "./join";

export type QueryValue = string | number | boolean | null;

/**
 * Represents the structure of a query body containing columns, joins, filters, limit, and offset.
 */
export interface QueryBodyData {
	columns?: string[];
	joins?: QueryTableJoin[];
	filters?: QueryFilters;
	limit?: number;
	offset?: number;
	order?: "ASC" | "DESC";
	order_by?: string;
}

/**
 * Represents the structure of a query body containing columns, joins, filters, limit, and offset.
 */
export interface QueryBody extends QueryBodyData { }

/**
 * Builder class for constructing QueryBody instances with a fluent interface.
 */
export class QueryBody {
	constructor() {
		this.columns = [];
		this.joins = [];
		this.limit = 10;
		this.filters = new QueryFilters();
	}

	/**
	 * Adds a column to the query.
	 * @param column - The column name to add.
	 * @returns The QueryBody instance for method chaining.
	 */
	add_column(column: string) {
		(this.columns ??= []).push(column);
		return this;
	}

	/**
	 * Sets the columns for the query.
	 * @param columns - An array of column names, or undefined to clear columns.
	 * @returns The QueryBody instance for method chaining.
	 */
	set_columns(columns: QueryBody["columns"]) {
		this.columns = columns;
		return this;
	}

	/**
	 * Adds a table join to the query.
	 * @param join - The QueryTableJoin instance to add.
	 * @returns The QueryBody instance for method chaining.
	 */
	add_join(join: QueryTableJoin) {
		(this.joins ??= []).push(join);
		return this;
	}

	/**
	 * Sets the filters for the query.
	 * @param filters - The QueryFilters instance to set.
	 * @returns The QueryBody instance for method chaining.
	 */
	set_filters(filters: QueryFilters) {
		this.filters = filters;
		return this;
	}

	/**
	 * Adds a filter condition to the query.
	 * @param condition - The QueryFilterCondition to add.
	 * @returns The QueryBody instance for method chaining.
	 */
	add_filter_condition(condition: QueryFilterCondition) {
		if (!this.filters) this.filters = new QueryFilters();

		this.filters.conditions.push(condition);
		return this;
	}

	/**
	 * Sets the limit for the query results.
	 * @param limit - The maximum number of results to return, or undefined to clear the limit.
	 * @returns The QueryBody instance for method chaining.
	 */
	set_limit(limit: QueryBody["limit"]) {
		this.limit = limit;
		return this;
	}

	/**
	 * Sets the offset for the query results.
	 * @param offset - The number of results to skip, or undefined to clear the offset.
	 * @returns The QueryBody instance for method chaining.
	 */
	set_offset(offset: QueryBody["offset"]) {
		this.offset = offset;
		return this;
	}

	/**
	 * Sets the order direction for the query results.
	 * @param order - The order direction ("ASC" or "DESC").
	 * @returns The QueryBody instance for method chaining.
	 */
	set_order(order: QueryBody["order"]) {
		this.order = order;
		return this;
	}

	/**
	 * Sets the column to order by for the query results.
	 * @param order_by - The column name to order by, or undefined to clear the order by.
	 * @returns The QueryBody instance for method chaining.
	 */
	set_order_by(order_by: QueryBody["order_by"]) {
		this.order_by = order_by;
		return this;
	}
}

/**
 * Represents a simplified query body structure for single record queries, containing only columns and joins.
 */
export interface QueryBodySingle {
	columns?: string[];
	joins?: QueryTableJoin[];
}
