import { sqliteTable, integer, text, primaryKey } from 'drizzle-orm/sqlite-core';

export const recordSets = sqliteTable('record_sets', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	slug: text('slug').notNull().unique(),
	position: integer('position').notNull().default(0),
	updatedAt: integer('updated_at').notNull().default(0)
});

export const records = sqliteTable('records', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	setId: integer('set_id')
		.notNull()
		.references(() => recordSets.id),
	name: text('name').notNull(),
	type: text('type').notNull(),
	value: text('value').notNull()
});

export const sites = sqliteTable('sites', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	slug: text('slug').notNull().unique(),
	description: text('description').notNull().default(''),
	position: integer('position').notNull().default(0),
	updatedAt: integer('updated_at').notNull().default(0)
});

export const apiKeys = sqliteTable('api_keys', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	keyHash: text('key_hash').notNull().unique(),
	createdAt: integer('created_at').notNull(),
	lastUsedAt: integer('last_used_at')
});

export const siteSets = sqliteTable(
	'site_sets',
	{
		siteId: integer('site_id')
			.notNull()
			.references(() => sites.id),
		setId: integer('set_id')
			.notNull()
			.references(() => recordSets.id)
	},
	(t) => [primaryKey({ columns: [t.siteId, t.setId] })]
);
