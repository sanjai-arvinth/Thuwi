CREATE TABLE `modules` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`project_id` integer NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`start_day` text,
	`target_day` text,
	`sort_order` real DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `modules_project_idx` ON `modules` (`project_id`);--> statement-breakpoint
CREATE TABLE `review_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`issue_id` integer,
	`rating` integer NOT NULL,
	`interval_days` integer NOT NULL,
	`xp` integer DEFAULT 0 NOT NULL,
	`day` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`issue_id`) REFERENCES `issues`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `review_logs_day_idx` ON `review_logs` (`day`);--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`issue_id` integer NOT NULL,
	`ease` real DEFAULT 2.5 NOT NULL,
	`interval_days` integer DEFAULT 0 NOT NULL,
	`reps` integer DEFAULT 0 NOT NULL,
	`lapses` integer DEFAULT 0 NOT NULL,
	`due_day` text NOT NULL,
	`last_reviewed_at` integer,
	`suspended` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`issue_id`) REFERENCES `issues`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reviews_issue_id_unique` ON `reviews` (`issue_id`);--> statement-breakpoint
CREATE INDEX `reviews_due_idx` ON `reviews` (`due_day`);--> statement-breakpoint
ALTER TABLE `active_timer` ADD `issue_ids` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `active_timer` ADD `logged_sec` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `active_timer` ADD `note` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `issues` ADD `module_id` integer REFERENCES modules(id);--> statement-breakpoint
ALTER TABLE `issues` ADD `parent_id` integer REFERENCES issues(id);--> statement-breakpoint
ALTER TABLE `issues` ADD `due_day` text;--> statement-breakpoint
CREATE INDEX `issues_module_idx` ON `issues` (`module_id`);--> statement-breakpoint
CREATE INDEX `issues_parent_idx` ON `issues` (`parent_id`);--> statement-breakpoint
ALTER TABLE `settings` ADD `auto_review` integer DEFAULT false NOT NULL;