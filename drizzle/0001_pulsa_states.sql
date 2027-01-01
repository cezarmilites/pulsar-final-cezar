CREATE TABLE IF NOT EXISTS `pulsa_states` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deviceId` varchar(64) NOT NULL,
	`data` text NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pulsa_states_id` PRIMARY KEY(`id`),
	CONSTRAINT `pulsa_states_deviceId_unique` UNIQUE(`deviceId`)
);
