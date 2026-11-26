ALTER TABLE `questions` ADD `guest_eligible` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `practice_sessions` ADD `question_order` text;