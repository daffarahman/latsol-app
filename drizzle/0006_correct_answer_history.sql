CREATE TABLE `correct_answer_history` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` text NOT NULL,
	`question_position` integer NOT NULL,
	`answered_at` integer,
	FOREIGN KEY (`session_id`) REFERENCES `practice_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`question_position`) REFERENCES `questions`(`position`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `correct_answer_history_session_idx` ON `correct_answer_history` (`session_id`,`id`);
--> statement-breakpoint
INSERT INTO `correct_answer_history` (`session_id`, `question_position`)
SELECT `session_id`, `position` FROM `practice_answers`
WHERE `result` = 'correct'
ORDER BY `session_id`, `position`;
