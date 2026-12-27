CREATE TABLE `collection_run` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cinema_id` text NOT NULL,
	`started_at` text NOT NULL,
	`finished_at` text NOT NULL,
	`status` text NOT NULL,
	`from_day` text NOT NULL,
	`to_day` text NOT NULL,
	`published_through` text,
	`screenings` integer NOT NULL,
	`error` text
);
--> statement-breakpoint
CREATE INDEX `run_cinema` ON `collection_run` (`cinema_id`,`id`);--> statement-breakpoint
CREATE TABLE `film` (
	`id` text PRIMARY KEY NOT NULL,
	`tmdb_id` integer,
	`title` text NOT NULL,
	`original_title` text,
	`original_language` text,
	`title_fr` text,
	`title_nl` text,
	`title_en` text,
	`year` integer,
	`directors` text NOT NULL,
	`runtime` integer,
	`synopsis_fr` text,
	`synopsis_nl` text,
	`synopsis_en` text,
	`poster_path` text
);
--> statement-breakpoint
CREATE TABLE `screening` (
	`id` text PRIMARY KEY NOT NULL,
	`cinema_id` text NOT NULL,
	`film_keys` text NOT NULL,
	`starts_at` text NOT NULL,
	`ends_at` text,
	`day` text NOT NULL,
	`room` text,
	`audio` text NOT NULL,
	`audio_languages` text NOT NULL,
	`subtitles` text,
	`version_raw` text,
	`format` text,
	`label` text,
	`tags` text NOT NULL,
	`pass_exceptions` text NOT NULL,
	`booking_url` text,
	`collected_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `screening_day` ON `screening` (`day`);--> statement-breakpoint
CREATE INDEX `screening_cinema_day` ON `screening` (`cinema_id`,`day`);--> statement-breakpoint
CREATE TABLE `source_film` (
	`cinema_id` text NOT NULL,
	`key` text NOT NULL,
	`title` text NOT NULL,
	`alt_titles` text NOT NULL,
	`directors` text NOT NULL,
	`year` integer,
	`runtime` integer,
	`url` text,
	`film_id` text,
	PRIMARY KEY(`cinema_id`, `key`)
);
--> statement-breakpoint
CREATE INDEX `source_film_film` ON `source_film` (`film_id`);--> statement-breakpoint
CREATE TABLE `tmdb_cache` (
	`path` text PRIMARY KEY NOT NULL,
	`body` text NOT NULL,
	`fetched_at` text NOT NULL
);
