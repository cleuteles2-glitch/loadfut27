-- Schema oficial Loadfut (também criado/migrado automaticamente pelo db.php)
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    plan ENUM('free','pro','admin') NOT NULL DEFAULT 'admin',
    created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_sessions (
    token VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    expires_at INT UNSIGNED NOT NULL,
    INDEX idx_sessions_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bankrolls (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NULL,
    name VARCHAR(120) NOT NULL,
    initial_capital DECIMAL(12,2) NOT NULL,
    created_at DATETIME NOT NULL,
    INDEX idx_bankrolls_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bets (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NULL,
    bankroll_id VARCHAR(64) NOT NULL,
    match_label VARCHAR(180) NOT NULL,
    market VARCHAR(120) NOT NULL,
    odd DECIMAL(8,2) NOT NULL,
    stake DECIMAL(12,2) NOT NULL,
    status ENUM('Pendente','Green','Red','Void') NOT NULL DEFAULT 'Pendente',
    created_at DATETIME NOT NULL,
    INDEX idx_bets_bankroll (bankroll_id),
    INDEX idx_bets_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS api_cache (
    cache_key VARCHAR(128) PRIMARY KEY,
    payload LONGTEXT NOT NULL,
    expires_at INT UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS api_usage_log (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    endpoint VARCHAR(180) NOT NULL,
    cache_hit TINYINT(1) NOT NULL DEFAULT 0,
    http_status SMALLINT UNSIGNED NOT NULL DEFAULT 200,
    duration_ms INT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL,
    INDEX idx_usage_created (created_at),
    INDEX idx_usage_endpoint (endpoint)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS radar_signals (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NULL,
    fixture_id VARCHAR(32) NOT NULL,
    match_label VARCHAR(180) NOT NULL,
    league_name VARCHAR(120) NOT NULL,
    market VARCHAR(120) NOT NULL,
    selection VARCHAR(120) NOT NULL,
    odd DECIMAL(8,2) NOT NULL,
    bookmaker VARCHAR(80) NOT NULL,
    result ENUM('Pendente','Green','Red','Void') NOT NULL DEFAULT 'Pendente',
    created_at DATETIME NOT NULL,
    INDEX idx_signals_user (user_id),
    INDEX idx_signals_fixture (fixture_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
