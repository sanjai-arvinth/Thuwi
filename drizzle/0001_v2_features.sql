CREATE TABLE `media` (
	`slot` text PRIMARY KEY NOT NULL,
	`mime` text NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`data` blob NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `treats` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`source` text DEFAULT '' NOT NULL,
	`habit_id` integer,
	`issue_id` integer,
	`earned_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`claimed_at` integer,
	FOREIGN KEY (`habit_id`) REFERENCES `habits`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`issue_id`) REFERENCES `issues`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `treats_claimed_idx` ON `treats` (`claimed_at`);--> statement-breakpoint
ALTER TABLE `habits` ADD `checklist` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `habits` ADD `checklist_day` text;--> statement-breakpoint
ALTER TABLE `habits` ADD `issue_id` integer REFERENCES issues(id);--> statement-breakpoint
ALTER TABLE `habits` ADD `custom_reward` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `issues` ADD `custom_reward` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `player` ADD `name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `change_log_limit` integer DEFAULT 50 NOT NULL;