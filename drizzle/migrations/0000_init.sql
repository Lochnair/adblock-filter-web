CREATE TABLE `record_sets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`position` integer NOT NULL DEFAULT 0,
	`updated_at` integer NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX `record_sets_slug_unique` ON `record_sets` (`slug`);

CREATE TABLE `records` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`set_id` integer NOT NULL REFERENCES `record_sets`(`id`),
	`name` text NOT NULL,
	`type` text NOT NULL,
	`value` text NOT NULL
);

CREATE TABLE `sites` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`description` text NOT NULL DEFAULT '',
	`position` integer NOT NULL DEFAULT 0,
	`updated_at` integer NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX `sites_slug_unique` ON `sites` (`slug`);

CREATE TABLE `site_sets` (
	`site_id` integer NOT NULL REFERENCES `sites`(`id`),
	`set_id` integer NOT NULL REFERENCES `record_sets`(`id`),
	PRIMARY KEY(`site_id`, `set_id`)
);

CREATE TABLE `api_keys` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`key_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	`last_used_at` integer
);
CREATE UNIQUE INDEX `api_keys_key_hash_unique` ON `api_keys` (`key_hash`);

INSERT INTO `record_sets` (`id`, `slug`, `position`, `updated_at`)
VALUES (1, 'default', 1, CAST(strftime('%s', 'now') AS integer));
