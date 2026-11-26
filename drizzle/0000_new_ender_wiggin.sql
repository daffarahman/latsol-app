CREATE TABLE `practice_actions` (
	`session_id` text NOT NULL,
	`request_id` text NOT NULL,
	`position` integer NOT NULL,
	`kind` text NOT NULL,
	`credit_delta` integer NOT NULL,
	PRIMARY KEY(`session_id`, `request_id`),
	FOREIGN KEY (`session_id`) REFERENCES `practice_sessions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`position`) REFERENCES `questions`(`position`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `practice_answers` (
	`session_id` text NOT NULL,
	`position` integer NOT NULL,
	`result` text NOT NULL,
	`wrong_count` integer NOT NULL,
	`selected_choice` integer,
	PRIMARY KEY(`session_id`, `position`),
	FOREIGN KEY (`session_id`) REFERENCES `practice_sessions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`position`) REFERENCES `questions`(`position`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `questions` (
	`position` integer PRIMARY KEY NOT NULL,
	`topic` text NOT NULL,
	`prompt` text NOT NULL,
	`choices` text NOT NULL,
	`correct_choice` integer NOT NULL,
	`hint` text NOT NULL,
	`steps` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `practice_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`position` integer DEFAULT 1 NOT NULL,
	`credits` integer NOT NULL,
	CONSTRAINT "nonnegative_credits" CHECK("practice_sessions"."credits" >= 0)
);
