import pg from 'pg';
import { env, hasDatabaseConfig } from './env.js';

const { Pool } = pg;

const TABLES = new Set([
  'shops', 'shop_users', 'shop_settings', 'shop_services', 'shop_pricing',
  'orders', 'order_files', 'order_items', 'payments', 'order_status_history', 'shop_payment_details',
  'subscriptions', 'audit_logs', 'platform_admins', 'payment_webhook_events'
]);

const RELATIONS = {
  shop_users: { shops: { table: 'shops', local: 'shop_id', foreign: 'id', many: false } },
  shops: { orders: { table: 'orders', local: 'id', foreign: 'shop_id', many: true } },
  orders: {
    shops: { table: 'shops', local: 'shop_id', foreign: 'id', many: false },
    order_files: { table: 'order_files', local: 'id', foreign: 'order_id', many: true },
    order_items: { table: 'order_items', local: 'id', foreign: 'order_id', many: true },
    order_status_history: { table: 'order_status_history', local: 'id', foreign: 'order_id', many: true }
  },
  subscriptions: { shops: { table: 'shops', local: 'shop_id', foreign: 'id', many: false } }
};

export const pool = hasDatabaseConfig
  ? new Pool({
      connectionString: env.DATABASE_URL,
      ssl: env.DATABASE_SSL === 'require' ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000
    })
  : null;

function quoteIdentifier(identifier) {
  if (!/^[a-z_][a-z0-9_]*$/i.test(identifier)) throw new Error(`Unsafe SQL identifier: ${identifier}`);
  return `"${identifier}"`;
}

function tableName(table) {
  if (!TABLES.has(table)) throw new Error(`Unknown database table: ${table}`);
  return `public.${quoteIdentifier(table)}`;
}

function splitTopLevel(value) {
  const parts = [];
  let start = 0;
  let depth = 0;
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] === '(') depth += 1;
    if (value[index] === ')') depth -= 1;
    if (value[index] === ',' && depth === 0) {
      parts.push(value.slice(start, index).trim());
      start = index + 1;
    }
  }
  const tail = value.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function parseSelection(selection) {
  const base = [];
  const relations = [];
  for (const part of splitTopLevel(selection || '*')) {
    const relationStart = part.indexOf('(');
    if (relationStart > 0 && part.endsWith(')')) {
      relations.push({ name: part.slice(0, relationStart).trim(), selection: part.slice(relationStart + 1, -1).trim() });
    } else {
      base.push(part);
    }
  }
  return { base, relations };
}

function baseSelectionSql(base) {
  if (!base.length || base.includes('*')) return '*';
  return base.map((column) => quoteIdentifier(column)).join(', ');
}

function normalizeError(error) {
  return error instanceof Error ? error : new Error(String(error));
}

function relationCount(row, relation) {
  return Number(row[relation.local] ?? 0);
}

async function hydrateRows(rows, table, selection, queryClient) {
  const { base, relations } = parseSelection(selection);
  if (!relations.length || !rows.length) return rows;
  const relationMap = RELATIONS[table] ?? {};
  return Promise.all(rows.map(async (row) => {
    const output = { ...row };
    for (const relation of relations) {
      const definition = relationMap[relation.name];
      if (!definition) throw new Error(`Unsupported relation ${table}.${relation.name}`);
      if (relation.name === 'orders' && table === 'shops' && relation.selection === 'count') {
        const result = await queryClient.query(`select count(*)::int as count from ${tableName('orders')} where shop_id = $1`, [relationCount(row, definition)]);
        output.orders = [{ count: result.rows[0].count }];
        continue;
      }
      const related = await queryClient.query(
        `select ${baseSelectionSql(parseSelection(relation.selection).base)} from ${tableName(definition.table)} where ${quoteIdentifier(definition.foreign)} = $1`,
        [row[definition.local]]
      );
      const hydrated = await hydrateRows(related.rows, definition.table, relation.selection, queryClient);
      output[relation.name] = definition.many ? hydrated : (hydrated[0] ?? null);
    }
    return output;
  }));
}

class QueryBuilder {
  constructor(client, table) {
    this.client = client;
    this.table = table;
    this.operation = null;
    this.values = null;
    this.selection = '*';
    this.filters = [];
    this.orders = [];
    this.limitValue = null;
    this.cardinality = null;
    this.countMode = false;
    this.head = false;
    this.conflictColumns = [];
  }

  select(selection = '*', options = {}) {
    this.selection = selection;
    this.operation ??= 'select';
    this.countMode = options.count === 'exact';
    this.head = options.head === true;
    return this;
  }

  insert(values) { this.operation = 'insert'; this.values = Array.isArray(values) ? values : [values]; return this; }
  update(values) { this.operation = 'update'; this.values = values; return this; }
  upsert(values, options = {}) { this.operation = 'upsert'; this.values = [values]; this.conflictColumns = String(options.onConflict || '').split(',').map((value) => value.trim()).filter(Boolean); return this; }
  delete() { this.operation = 'delete'; return this; }
  eq(column, value) { this.filters.push({ type: 'eq', column, value }); return this; }
  in(column, values) { this.filters.push({ type: 'in', column, values }); return this; }
  gte(column, value) { this.filters.push({ type: 'gte', column, value }); return this; }
  or(expression) { this.filters.push({ type: 'or', expression }); return this; }
  order(column, options = {}) { this.orders.push({ column, ascending: options.ascending !== false }); return this; }
  limit(value) { this.limitValue = value; return this; }
  single() { this.cardinality = 'single'; return this; }
  maybeSingle() { this.cardinality = 'maybeSingle'; return this; }

  async execute() {
    if (!this.client) return { data: null, error: new Error('DATABASE_NOT_CONFIGURED') };
    try {
      const parameters = [];
      const where = this.operation === 'update' ? '' : this.buildWhere(parameters);
      let result;
      if (this.countMode && this.operation === 'select') {
        result = await this.client.query(`select count(*)::int as count from ${tableName(this.table)}${where}`, parameters);
        return { data: this.head ? null : result.rows, error: null, count: result.rows[0].count };
      }
      if (this.operation === 'select') {
        const sql = `select ${baseSelectionSql(parseSelection(this.selection).base)} from ${tableName(this.table)}${where}${this.orderSql()}${this.limitSql()}`;
        result = await this.client.query(sql, parameters);
        result.rows = await hydrateRows(result.rows, this.table, this.selection, this.client);
      } else if (this.operation === 'insert' || this.operation === 'upsert') {
        result = await this.insertQuery();
        result.rows = await hydrateRows(result.rows, this.table, this.selection, this.client);
      } else if (this.operation === 'update') {
        result = await this.updateQuery(parameters);
        result.rows = await hydrateRows(result.rows, this.table, this.selection, this.client);
      } else if (this.operation === 'delete') {
        result = await this.client.query(`delete from ${tableName(this.table)}${where}`, parameters);
      } else {
        throw new Error(`Unsupported database operation: ${this.operation}`);
      }
      let data = result.rows ?? null;
      if (this.cardinality) {
        if (data.length === 0) data = null;
        else if (data.length > 1) throw new Error(`Expected one row from ${this.table}, received ${data.length}.`);
        else data = data[0];
      }
      return { data, error: null };
    } catch (error) {
      return { data: null, error: normalizeError(error) };
    }
  }

  async insertQuery() {
    const rows = this.values;
    const columns = Object.keys(rows[0] ?? {});
    if (!columns.length) throw new Error('Insert values are required.');
    const params = [];
    const groups = rows.map((row) => `(${columns.map((column) => { params.push(row[column]); return `$${params.length}`; }).join(', ')})`);
    const conflict = this.operation === 'upsert' && this.conflictColumns.length
      ? ` on conflict (${this.conflictColumns.map(quoteIdentifier).join(', ')}) do update set ${columns.filter((column) => !this.conflictColumns.includes(column)).map((column) => `${quoteIdentifier(column)} = excluded.${quoteIdentifier(column)}`).join(', ')}`
      : this.operation === 'upsert' ? ' on conflict do nothing' : '';
    return this.client.query(`insert into ${tableName(this.table)} (${columns.map(quoteIdentifier).join(', ')}) values ${groups.join(', ')}${conflict} returning *`, params);
  }

  async updateQuery(parameters) {
    const columns = Object.keys(this.values ?? {});
    const sets = columns.map((column) => { parameters.push(this.values[column]); return `${quoteIdentifier(column)} = $${parameters.length}`; });
    const where = this.buildWhere(parameters);
    return this.client.query(`update ${tableName(this.table)} set ${sets.join(', ')}${where} returning *`, parameters);
  }

  buildWhere(parameters) {
    if (!this.filters.length) return '';
    const clauses = this.filters.map((filter) => {
      if (filter.type === 'eq') { parameters.push(filter.value); return `${quoteIdentifier(filter.column)} = $${parameters.length}`; }
      if (filter.type === 'gte') { parameters.push(filter.value); return `${quoteIdentifier(filter.column)} >= $${parameters.length}`; }
      if (filter.type === 'in') {
        if (!filter.values.length) return 'false';
        const placeholders = filter.values.map((value) => { parameters.push(value); return `$${parameters.length}`; });
        return `${quoteIdentifier(filter.column)} in (${placeholders.join(', ')})`;
      }
      if (filter.type === 'or') {
        const parts = String(filter.expression).split(',').map((part) => part.trim()).filter(Boolean).map((part) => {
          const match = part.match(/^([a-z_]+)\.ilike\.%(.+)%$/i);
          if (!match) throw new Error('Unsupported OR filter.');
          parameters.push(`%${match[2]}%`);
          return `${quoteIdentifier(match[1])} ilike $${parameters.length}`;
        });
        return `(${parts.join(' or ')})`;
      }
      throw new Error(`Unsupported filter ${filter.type}`);
    });
    return ` where ${clauses.join(' and ')}`;
  }

  orderSql() { return this.orders.map((order) => ` order by ${quoteIdentifier(order.column)} ${order.ascending ? 'asc' : 'desc'}`).join(''); }
  limitSql() { return this.limitValue == null ? '' : ` limit ${Math.max(1, Math.min(10_000, Number(this.limitValue)))}`; }
  then(resolve, reject) { return this.execute().then(resolve, reject); }
}

class DatabaseClient {
  constructor(storageClient = null) {
    this.storage = storageClient?.storage;
    this.auth = storageClient?.auth;
  }

  from(table) { return new QueryBuilder(pool, table); }

  async rpc(functionName, args = {}) {
    if (!pool) return { data: null, error: new Error('DATABASE_NOT_CONFIGURED') };
    if (functionName !== 'claim_expired_order_files') return { data: null, error: new Error(`Unsupported RPC: ${functionName}`) };
    try {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const result = await client.query(`
          select * from public.order_files
          where deleted_at is null and expires_at <= now()
            and (deletion_claimed_at is null or deletion_claimed_at < now() - interval '15 minutes')
          order by expires_at asc
          limit $1
          for update skip locked
        `, [Math.max(1, Math.min(Number(args.batch_size ?? 50), 500))]);
        const claimed = [];
        for (const row of result.rows) {
          const update = await client.query(`update public.order_files set deletion_claimed_at = now(), deletion_attempts = deletion_attempts + 1 where id = $1 returning *`, [row.id]);
          claimed.push(update.rows[0]);
        }
        await client.query('commit');
        return { data: claimed, error: null };
      } catch (error) {
        await client.query('rollback');
        throw error;
      } finally { client.release(); }
    } catch (error) { return { data: null, error: normalizeError(error) }; }
  }
}

export const database = hasDatabaseConfig ? new DatabaseClient() : null;

export function createDatabaseClient(storageClient) {
  return hasDatabaseConfig ? new DatabaseClient(storageClient) : null;
}
