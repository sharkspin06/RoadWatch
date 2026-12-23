-- Roadwatch community reports: one-time setup.
-- Run as an admin user, e.g.:  mysql -u root -p < sql/setup.sql
-- Copy this file to sql/setup.sql, set the password below, and put the same password in api/config.php (DB_PASS).

CREATE DATABASE IF NOT EXISTS roadwatch CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'roadwatch'@'127.0.0.1' IDENTIFIED WITH mysql_native_password BY 'change-me-db-password';
-- mysql_native_password lets XAMPP's PHP 8.0 log in to MySQL 8.0 over a plain local connection.
-- The public API only reads and adds reports. Moderation (UPDATE) can be granted later to a separate admin user.
GRANT SELECT, INSERT ON roadwatch.* TO 'roadwatch'@'127.0.0.1';

USE roadwatch;

CREATE TABLE IF NOT EXISTS community_reports (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  type        ENUM('crash','breakdown','obstruction','hazard') NOT NULL,
  impact      ENUM('blocked','lane','clear') NOT NULL,
  road        VARCHAR(120) NOT NULL,
  description VARCHAR(500) NOT NULL,
  lat         DECIMAL(9,6) NOT NULL,
  lng         DECIMAL(9,6) NOT NULL,
  status      ENUM('active','hidden','resolved') NOT NULL DEFAULT 'active',
  ip_hash     CHAR(64) NOT NULL,              -- salted SHA-256 of the IP, used only for rate limiting
  created_at  DATETIME NOT NULL,              -- UTC
  expires_at  DATETIME NOT NULL,              -- UTC
  KEY idx_live (status, expires_at),
  KEY idx_rate (ip_hash, created_at)
) ENGINE=InnoDB;

-- Congestion readings (api/congestion.php), one row every SAMPLE_MINUTES.
CREATE TABLE IF NOT EXISTS congestion_samples (
  id        INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  taken_at  DATETIME NOT NULL,          -- UTC
  level     DECIMAL(5,1) NOT NULL,      -- % extra travel time vs free flow
  roads_ok  TINYINT UNSIGNED NOT NULL,  -- how many of the 12 roads answered
  detail    TEXT NOT NULL,              -- per-road JSON
  KEY idx_time (taken_at)
) ENGINE=InnoDB;
