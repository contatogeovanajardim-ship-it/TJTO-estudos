CREATE TABLE `active_timer` (
	`id` text PRIMARY KEY DEFAULT 'atual' NOT NULL,
	`started_at` integer NOT NULL,
	`accumulated_sec` integer DEFAULT 0 NOT NULL,
	`running_since` integer,
	`payload` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `activities` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`start_time` text,
	`end_time` text,
	`planned_min` integer DEFAULT 0 NOT NULL,
	`discipline_id` text,
	`topic_id` text,
	`subtopic` text,
	`contest_id` text,
	`track` text DEFAULT 'ambos' NOT NULL,
	`method` text,
	`priority` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'nao_iniciado' NOT NULL,
	`rescheduled_from_id` text,
	`template_block_id` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`rescheduled_from_id`) REFERENCES `activities`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`template_block_id`) REFERENCES `schedule_template_blocks`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `activities_date_idx` ON `activities` (`date`);--> statement-breakpoint
CREATE TABLE `attachments` (
	`id` text PRIMARY KEY NOT NULL,
	`entity` text NOT NULL,
	`entity_id` text NOT NULL,
	`file_name` text NOT NULL,
	`mime_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`data` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `attachments_entity_idx` ON `attachments` (`entity`,`entity_id`);--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` text PRIMARY KEY NOT NULL,
	`entity` text NOT NULL,
	`entity_id` text NOT NULL,
	`action` text NOT NULL,
	`before` text,
	`after` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `audit_entity_idx` ON `audit_log` (`entity`,`entity_id`);--> statement-breakpoint
CREATE TABLE `case_law` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`court` text NOT NULL,
	`theme` text NOT NULL,
	`identifier` text NOT NULL,
	`thesis` text NOT NULL,
	`judged_on` text,
	`published_on` text,
	`rapporteur` text,
	`discipline_id` text,
	`related_law` text,
	`importance` integer DEFAULT 2 NOT NULL,
	`source_url` text NOT NULL,
	`source_checked_on` text,
	`study_status` text DEFAULT 'pendente' NOT NULL,
	`review_on` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `cash_openings` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `clients` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`cpf` text,
	`phone` text,
	`email` text,
	`birth_date` text,
	`address` text,
	`first_contact_on` text,
	`origin` text,
	`status` text DEFAULT 'novo' NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `clients_cpf_uq` ON `clients` (`cpf`) WHERE cpf is not null and deleted_at is null;--> statement-breakpoint
CREATE TABLE `consultations` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text,
	`prospect_name` text,
	`date` text NOT NULL,
	`kind` text,
	`subject` text,
	`area` text,
	`responsible` text,
	`origin` text,
	`summary` text,
	`next_step` text,
	`return_on` text,
	`status` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `contests` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`institution` text,
	`board` text,
	`board_confirmed` integer DEFAULT false NOT NULL,
	`situation` text,
	`phase` text DEFAULT 'pre_edital' NOT NULL,
	`is_main` integer DEFAULT false NOT NULL,
	`is_historical_reference` integer DEFAULT false NOT NULL,
	`reference_year` integer,
	`registration_start` text,
	`registration_end` text,
	`exam_date` text,
	`exam_date_official` integer DEFAULT false NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `disciplines` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`color` text DEFAULT '#64748b' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `edital_imports` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text,
	`attachment_id` text,
	`extracted` text,
	`status` text DEFAULT 'rascunho' NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`attachment_id`) REFERENCES `attachments`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `error_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`discipline_id` text,
	`topic_id` text,
	`subtopic` text,
	`board` text,
	`contest_id` text,
	`track` text DEFAULT 'ambos' NOT NULL,
	`question_ref` text,
	`statement` text,
	`marked_answer` text,
	`correct_answer` text,
	`explanation` text,
	`legal_basis` text,
	`article` text,
	`case_law` text,
	`personal_note` text,
	`link` text,
	`reason` text,
	`reviewed` integer DEFAULT false NOT NULL,
	`recurrences` integer DEFAULT 0 NOT NULL,
	`question_log_id` text,
	`mock_exam_id` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`question_log_id`) REFERENCES `question_logs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`mock_exam_id`) REFERENCES `mock_exams`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `errors_topic_idx` ON `error_entries` (`topic_id`);--> statement-breakpoint
CREATE TABLE `essays` (
	`id` text PRIMARY KEY NOT NULL,
	`theme` text NOT NULL,
	`discipline_id` text,
	`date` text NOT NULL,
	`body` text,
	`lines` integer,
	`time_min` integer,
	`score` real,
	`max_score` real,
	`criteria` text,
	`grammar_errors` text,
	`legal_errors` text,
	`improvements` text,
	`correction_source` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `expense_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`group` text NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`category_id` text NOT NULL,
	`description` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`date` text NOT NULL,
	`paid_on` text,
	`status` text DEFAULT 'pendente' NOT NULL,
	`payment_method` text,
	`payer` text,
	`client_id` text,
	`service_id` text,
	`maternity_contribution_id` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`category_id`) REFERENCES `expense_categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `expenses_date_idx` ON `expenses` (`date`);--> statement-breakpoint
CREATE TABLE `fee_installments` (
	`id` text PRIMARY KEY NOT NULL,
	`service_id` text NOT NULL,
	`number` integer NOT NULL,
	`due_date` text,
	`amount_cents` integer NOT NULL,
	`description` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `goals` (
	`id` text PRIMARY KEY NOT NULL,
	`period` text NOT NULL,
	`metric` text NOT NULL,
	`target` real NOT NULL,
	`label` text,
	`active` integer DEFAULT true NOT NULL,
	`valid_from` text,
	`valid_to` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `law_articles` (
	`id` text PRIMARY KEY NOT NULL,
	`law_id` text NOT NULL,
	`label` text NOT NULL,
	`status` text DEFAULT 'pendente' NOT NULL,
	`difficult` integer DEFAULT false NOT NULL,
	`review_count` integer DEFAULT 0 NOT NULL,
	`last_read_on` text,
	`mastery` integer,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`law_id`) REFERENCES `laws`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `law_articles_law_idx` ON `law_articles` (`law_id`);--> statement-breakpoint
CREATE TABLE `laws` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`short_name` text,
	`discipline_id` text,
	`total_articles` integer,
	`required_by_edital` integer,
	`last_read_on` text,
	`legislative_changes` text,
	`source_url` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `maternity_cases` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`service_id` text,
	`expected_birth` text,
	`actual_birth` text,
	`last_period` text,
	`expected_benefit_start` text,
	`status` text DEFAULT 'em_acompanhamento' NOT NULL,
	`inss_protocol_on` text,
	`request_number` text,
	`decision_on` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `maternity_contributions` (
	`id` text PRIMARY KEY NOT NULL,
	`case_id` text NOT NULL,
	`issued_on` text,
	`competence` text,
	`amount_cents` integer NOT NULL,
	`paid_by` text,
	`paid_on` text,
	`status` text DEFAULT 'pendente' NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`case_id`) REFERENCES `maternity_cases`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `mock_exams` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`contest_id` text,
	`position_id` text,
	`board` text,
	`date` text NOT NULL,
	`total_questions` integer NOT NULL,
	`correct` integer NOT NULL,
	`wrong` integer NOT NULL,
	`score` real,
	`duration_min` integer,
	`time_used_min` integer,
	`distribution` text,
	`is_template` integer DEFAULT false NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`position_id`) REFERENCES `positions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `news_items` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text,
	`date` text NOT NULL,
	`title` text NOT NULL,
	`category` text,
	`classification` text NOT NULL,
	`source` text NOT NULL,
	`url` text,
	`summary` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `plan_phases` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`start_date` text,
	`end_date` text,
	`objectives` text NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `positions` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text NOT NULL,
	`name` text NOT NULL,
	`track` text,
	`specialty` text,
	`education` text,
	`requirements` text,
	`questions_count` integer,
	`stages` text,
	`provisional` integer DEFAULT true NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `question_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`discipline_id` text,
	`topic_id` text,
	`board` text,
	`contest_id` text,
	`track` text DEFAULT 'ambos' NOT NULL,
	`platform` text,
	`total` integer NOT NULL,
	`correct` integer NOT NULL,
	`wrong` integer NOT NULL,
	`time_min` integer,
	`mock_exam_id` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`mock_exam_id`) REFERENCES `mock_exams`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `qlogs_date_idx` ON `question_logs` (`date`);--> statement-breakpoint
CREATE TABLE `receipts` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text,
	`service_id` text,
	`installment_id` text,
	`kind` text DEFAULT 'honorario' NOT NULL,
	`received_on` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`payment_method` text,
	`description` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`installment_id`) REFERENCES `fee_installments`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `receipts_date_idx` ON `receipts` (`received_on`);--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`discipline_id` text,
	`topic_id` text,
	`original_study_date` text,
	`due_date` text NOT NULL,
	`interval_label` text,
	`kind` text,
	`time_min` integer,
	`mastery` text,
	`status` text DEFAULT 'pendente' NOT NULL,
	`done_on` text,
	`source_error_id` text,
	`rescheduled_from_id` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`source_error_id`) REFERENCES `error_entries`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`rescheduled_from_id`) REFERENCES `reviews`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `reviews_due_idx` ON `reviews` (`due_date`);--> statement-breakpoint
CREATE TABLE `schedule_template_blocks` (
	`id` text PRIMARY KEY NOT NULL,
	`weekday` integer NOT NULL,
	`slot` integer NOT NULL,
	`discipline_id` text,
	`label` text NOT NULL,
	`method` text,
	`start_time` text,
	`duration_min` integer DEFAULT 60 NOT NULL,
	`track` text DEFAULT 'ambos' NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `services` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`area` text NOT NULL,
	`modality` text,
	`description` text,
	`counterparty` text,
	`demand_type` text,
	`contracted_on` text,
	`fee_total_cents` integer DEFAULT 0 NOT NULL,
	`monthly_fee_cents` integer,
	`payment_method` text,
	`installments` integer DEFAULT 1 NOT NULL,
	`phase` text,
	`status` text DEFAULT 'em_andamento' NOT NULL,
	`process_number` text,
	`consultation_id` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`consultation_id`) REFERENCES `consultations`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `study_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer NOT NULL,
	`duration_sec` integer NOT NULL,
	`discipline_id` text,
	`topic_id` text,
	`subtopic` text,
	`contest_id` text,
	`track` text DEFAULT 'ambos' NOT NULL,
	`method` text,
	`activity_id` text,
	`source` text DEFAULT 'manual' NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`activity_id`) REFERENCES `activities`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sessions_date_idx` ON `study_sessions` (`date`);--> statement-breakpoint
CREATE TABLE `syllabus_items` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text NOT NULL,
	`position_id` text,
	`discipline_id` text,
	`topic_id` text,
	`text` text NOT NULL,
	`weight` real,
	`questions_count` integer,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`position_id`) REFERENCES `positions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `syllabus_contest_idx` ON `syllabus_items` (`contest_id`);--> statement-breakpoint
CREATE TABLE `topics` (
	`id` text PRIMARY KEY NOT NULL,
	`discipline_id` text NOT NULL,
	`parent_id` text,
	`name` text NOT NULL,
	`track` text DEFAULT 'ambos' NOT NULL,
	`status` text DEFAULT 'nao_estudado' NOT NULL,
	`mastery` text,
	`first_studied_on` text,
	`priority` integer DEFAULT 0 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`parent_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `topics_discipline_idx` ON `topics` (`discipline_id`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);