ALTER TABLE `practice_sessions` ADD `run_id` text;--> statement-breakpoint
ALTER TABLE `auth_user` ADD `role` text DEFAULT 'user' NOT NULL;