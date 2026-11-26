CREATE TABLE `auth_replaced_session` (
	`token_prefix` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `auth_replaced_session_expires_at_idx` ON `auth_replaced_session` (`expires_at`);
--> statement-breakpoint
INSERT INTO `auth_replaced_session` (`token_prefix`, `expires_at`)
SELECT substr(token, 1, 24), expires_at
FROM (
	SELECT token, expires_at, row_number() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) AS session_order
	FROM `auth_session`
	WHERE expires_at > unixepoch() * 1000
)
WHERE session_order > 1;
--> statement-breakpoint
DELETE FROM `auth_session` WHERE id IN (
	SELECT id FROM (
		SELECT id, row_number() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) AS session_order
		FROM `auth_session`
		WHERE expires_at > unixepoch() * 1000
	)
	WHERE session_order > 1
);
--> statement-breakpoint
CREATE TRIGGER `auth_session_replace_previous` AFTER INSERT ON `auth_session`
BEGIN
	DELETE FROM `auth_replaced_session` WHERE expires_at <= unixepoch() * 1000;
	INSERT OR REPLACE INTO `auth_replaced_session` (`token_prefix`, `expires_at`)
	SELECT substr(token, 1, 24), expires_at
	FROM `auth_session`
	WHERE user_id = NEW.user_id AND id <> NEW.id AND expires_at > unixepoch() * 1000;
	DELETE FROM `auth_session` WHERE user_id = NEW.user_id AND id <> NEW.id;
END;
