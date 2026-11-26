CREATE TABLE `credit_codes` (
	`code` text PRIMARY KEY NOT NULL,
	`credits` integer NOT NULL,
	`created_at` integer NOT NULL,
	`created_by` text NOT NULL,
	`redeemed_by` text,
	FOREIGN KEY (`created_by`) REFERENCES `auth_user`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`redeemed_by`) REFERENCES `auth_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "positive_code_credits" CHECK("credit_codes"."credits" > 0)
);
--> statement-breakpoint
CREATE INDEX `credit_codes_creator_idx` ON `credit_codes` (`created_by`,`created_at`);