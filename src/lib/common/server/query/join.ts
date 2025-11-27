// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { QueryFilterCondition } from "./filter";

export type QueryTableJoinMethod = "inner" | "left";

/**
 * Represents the column mapping for a table join, specifying the source and target columns.
 */
export interface QueryTableJoinColumn {
	from: string;
	to: string;
}

/**
 * Represents the structure of a table join configuration, including the table name, join method, column mapping, selected columns, and filter conditions.
 */
export interface QueryTableJoin {
	table: string;
	method?: QueryTableJoinMethod;
	join_column: QueryTableJoinColumn;
	columns?: string[];
	conditions?: QueryFilterCondition[];
}

/**
 * Builder class for constructing QueryTableJoin instances with a fluent interface.
 */
export class QueryTableJoin {
	/**
	 * Creates a new QueryTableJoin instance.
	 * @param table - The name of the table to join.
	 * @param from_column - The column name from the source table.
	 * @param to_column - The column name from the target table.
	 */
	constructor(table: QueryTableJoin["table"], from_column: QueryTableJoinColumn["from"], to_column: QueryTableJoinColumn["to"]) {
		this.table = table;
		this.method = "left";
		this.join_column = {
			from: from_column,
			to: to_column
		};
	}

	/**
	 * Adds a column to select from the joined table.
	 * @param column - The column name to add.
	 * @returns The QueryTableJoin instance for method chaining.
	 */
	add_column(column: string) {
		(this.columns ??= []).push(column);
		return this;
	}

	/**
	 * Sets the columns to select from the joined table.
	 * @param columns - An array of column names, or undefined to clear columns.
	 * @returns The QueryTableJoin instance for method chaining.
	 */
	set_columns(columns: QueryTableJoin["columns"]) {
		this.columns = columns;
		return this;
	}

	/**
	 * Adds a filter condition to the join.
	 * @param condition - The QueryFilterCondition to add.
	 * @returns The QueryTableJoin instance for method chaining.
	 */
	add_condition(condition: QueryFilterCondition) {
		(this.conditions ??= []).push(condition);
		return this;
	}

	/**
	 * Sets the join method.
	 * @param method - The QueryTabjeJoinMethod to set.
	 * @returns The QueryTableJoin instance for method chaining.
	 */
	set_method(method: QueryTableJoinMethod) {
		this.method = method;
		return this;
	}
}
