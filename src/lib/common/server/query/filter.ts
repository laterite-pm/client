// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { QueryValue } from "./body";

export type QueryFilterMethod = "like" | "equal" | "notequal" | "greaterthan" | "lessthan" | "isnull";

export type QueryFilterOperator = "and" | "or";

/**
 * Represents the table and columns that a filter condition applies to.
 */
export interface QueryFilterOn {
	table: string;
	columns: string[];
}

/**
 * Represents a single filter condition with a method, target tables/columns, and optional values to compare against.
 */
export interface QueryFilterCondition {
	method: QueryFilterMethod;
	on: QueryFilterOn[];
	value?: QueryValue[];
	lateral_value?: [string, string][];
}

/**
 * Builder class for constructing QueryFilterCondition instances with a fluent interface.
 */
export class QueryFilterCondition {
	/**
	 * Creates a new QueryFilterCondition instance.
	 * @param method - The filter method to use (like, equal, notequal, greaterthan, lessthan, isnull).
	 */
	constructor(method: QueryFilterMethod) {
		this.method = method;
		this.on = [];
	}

	/**
	 * Adds a table and columns to apply the filter condition on.
	 * @param table - The table name.
	 * @param columns - An array of column names to filter on.
	 * @returns The QueryFilterCondition instance for method chaining.
	 */
	add_on(table: QueryFilterOn["table"], columns: QueryFilterOn["columns"]) {
		this.on.push({
			table: table,
			columns: columns
		});

		return this;
	}

	/**
	 * Adds a value to compare against in the filter condition.
	 * @param value - The value to add (string, number, boolean, or null).
	 * @returns The QueryFilterCondition instance for method chaining.
	 */
	add_value(value: QueryValue) {
		(this.value ??= []).push(value);
		return this;
	}

	/**
	 * Adds a lateral value to compare against in the filter condition.
	 * @param value - The value to add (string, number, boolean, or null).
	 * @returns The QueryFilterCondition instance for method chaining.
	 */
	add_lateral_value(value: [string, string]) {
		(this.lateral_value ??= []).push(value);
		return this;
	}
}

/**
 * Represents a collection of filter conditions combined with an operator (and/or).
 */
export interface QueryFilters {
	operator?: QueryFilterOperator;
	conditions: QueryFilterCondition[];
}

/**
 * Builder class for constructing QueryFilters instances with a fluent interface.
 */
export class QueryFilters {
	/**
	 * Creates a new QueryFilters instance with default "or" operator.
	 */
	constructor() {
		this.operator = "or";
		this.conditions = [];
	}

	/**
	 * Sets the operator to combine filter conditions.
	 * @param operator - The operator to use ("and" or "or").
	 * @returns The QueryFilters instance for method chaining.
	 */
	set_operator(operator: QueryFilterOperator) {
		this.operator = operator;
		return this;
	}

	/**
	 * Adds a filter condition to the filters.
	 * @param condition - The QueryFilterCondition to add.
	 * @returns The QueryFilters instance for method chaining.
	 */
	add_condition(condition: QueryFilterCondition) {
		(this.conditions ??= []).push(condition);
		return this;
	}
}
