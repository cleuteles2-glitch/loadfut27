<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$configPath = __DIR__ . '/config.php';
$config = file_exists($configPath) ? require $configPath : [];
$apiKey = trim((string)($config['api_key'] ?? ''));
$baseUrl = rtrim((string)($config['base_url'] ?? 'https://v3.football.api-sports.io'), '/');

if ($apiKey === '') {
    echo json_encode([
        'configured' => false,
        'cached'     => false,
        'results'    => 0,
        'response'   => [],
        'message'    => 'Chave da API-Football não configurada em api/config.php',
    ]);
    exit;
}

require_once __DIR__ . '/db.php';

$rawPath = (string)($_GET['__path'] ?? '/status');
$targetPath = '/' . ltrim($rawPath, '/');
if ($targetPath === '/') {
    $targetPath = '/status';
}

$params = $_GET;
$forceRefresh = ($params['_refresh'] ?? '') === '1';
unset($params['__path'], $params['_refresh']);

$queryString = http_build_query($params);
$cacheKey = $targetPath . ($queryString !== '' ? '?' . $queryString : '');
$cacheHash = sha1($cacheKey);
$upstreamUrl = $baseUrl . $cacheKey;

function getTtlSeconds(string $endpoint): int {
    if (str_contains($endpoint, 'live=all') || str_starts_with($endpoint, '/fixtures/events')) {
        return 15 * 60; // 15 min para ao vivo e eventos
    }
    if (
        str_starts_with($endpoint, '/fixtures/headtohead') ||
        str_starts_with($endpoint, '/predictions')
    ) {
        return 24 * 60 * 60; // 24h para dados pré-live estáticos
    }
    if (str_starts_with($endpoint, '/standings')) {
        return 12 * 60 * 60; // 12h para classificação
    }
    if (
        str_starts_with($endpoint, '/fixtures/statistics') ||
        str_starts_with($endpoint, '/fixtures/players') ||
        str_starts_with($endpoint, '/odds') ||
        str_starts_with($endpoint, '/fixtures')
    ) {
        return 8 * 60 * 60; // 8h para agenda pré-live, odds e estatísticas
    }
    return 12 * 60 * 60;
}

$ttl = getTtlSeconds($cacheKey);
$now = time();
$startedAt = microtime(true);

function logApiUsage(?PDO $pdo, string $endpoint, bool $cacheHit, int $httpStatus, float $startedAt): void {
    if ($pdo === null) {
        return;
    }
    try {
        $durationMs = (int)round((microtime(true) - $startedAt) * 1000);
        $stmt = $pdo->prepare(
            'INSERT INTO api_usage_log (endpoint, cache_hit, http_status, duration_ms, created_at) VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([substr($endpoint, 0, 180), $cacheHit ? 1 : 0, $httpStatus, $durationMs, date('Y-m-d H:i:s')]);
    } catch (Throwable $e) {
        // Silencioso para nunca interromper a resposta
    }
}

// 1. Tenta ler do cache MySQL (tabela api_cache)
$pdo = null;
try {
    $pdo = getLoadfutPdo();
    if (!$forceRefresh) {
        $stmt = $pdo->prepare('SELECT payload, expires_at FROM api_cache WHERE cache_key = ? LIMIT 1');
        $stmt->execute([$cacheHash]);
        $row = $stmt->fetch();
        if ($row && (int)$row['expires_at'] > $now) {
            $decoded = json_decode((string)$row['payload'], true);
            if (is_array($decoded)) {
                $decoded['configured'] = true;
                $decoded['cached'] = true;
                $decoded['cacheDriver'] = 'mysql';
                logApiUsage($pdo, $targetPath, true, 200, $startedAt);
                echo json_encode($decoded);
                exit;
            }
        }
    }
} catch (Throwable $e) {
    $pdo = null; // Fallback silencioso para cache em arquivo
}

// 2. Fallback: cache em arquivo se MySQL não estiver disponível
$cacheDir = __DIR__ . '/cache';
$cacheFile = $cacheDir . '/' . $cacheHash . '.json';
if ($pdo === null && !$forceRefresh && file_exists($cacheFile)) {
    $age = $now - (int)filemtime($cacheFile);
    if ($age >= 0 && $age < $ttl) {
        $cachedRaw = file_get_contents($cacheFile);
        if ($cachedRaw !== false) {
            $decoded = json_decode($cachedRaw, true);
            if (is_array($decoded)) {
                $decoded['configured'] = true;
                $decoded['cached'] = true;
                $decoded['cacheDriver'] = 'file';
                echo json_encode($decoded);
                exit;
            }
        }
    }
}

$responseBody = '';
$httpCode = 200;
$remaining = null;
$limit = null;

if (function_exists('curl_init')) {
    $ch = curl_init($upstreamUrl);
    $respHeaders = [];

    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 20,
        CURLOPT_HTTPHEADER     => [
            'x-apisports-key: ' . $apiKey,
            'Accept: application/json',
        ],
        CURLOPT_HEADERFUNCTION => static function ($curl, $header) use (&$respHeaders) {
            $len = strlen($header);
            $parts = explode(':', $header, 2);
            if (count($parts) === 2) {
                $respHeaders[strtolower(trim($parts[0]))] = trim($parts[1]);
            }
            return $len;
        },
    ]);

    $result = curl_exec($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr = curl_error($ch);
    curl_close($ch);

    if ($result === false) {
        http_response_code(502);
        echo json_encode([
            'configured' => true,
            'cached'     => false,
            'results'    => 0,
            'response'   => [],
            'error'      => 'Erro cURL: ' . $curlErr,
        ]);
        exit;
    }

    $responseBody = (string)$result;
    if (isset($respHeaders['x-ratelimit-requests-remaining'])) {
        $remaining = (int)$respHeaders['x-ratelimit-requests-remaining'];
    }
    if (isset($respHeaders['x-ratelimit-requests-limit'])) {
        $limit = (int)$respHeaders['x-ratelimit-requests-limit'];
    }
} else {
    $ctx = stream_context_create([
        'http' => [
            'method'  => 'GET',
            'timeout' => 20,
            'header'  => "x-apisports-key: {$apiKey}\r\nAccept: application/json\r\n",
        ],
    ]);
    $result = @file_get_contents($upstreamUrl, false, $ctx);
    if ($result === false) {
        http_response_code(502);
        echo json_encode([
            'configured' => true,
            'cached'     => false,
            'results'    => 0,
            'response'   => [],
            'error'      => 'Falha ao conectar à API-Football.',
        ]);
        exit;
    }
    $responseBody = $result;
}

$data = json_decode($responseBody, true);
if (!is_array($data)) {
    http_response_code(502);
    echo json_encode([
        'configured' => true,
        'cached'     => false,
        'results'    => 0,
        'response'   => [],
        'error'      => 'Resposta inválida da API-Football.',
    ]);
    exit;
}

$data['configured'] = true;
$data['cached'] = false;
$data['cachedAt'] = date('c', $now);
$data['quota'] = [
    'remaining' => $remaining,
    'limit'     => $limit,
];

$hasErrors = isset($data['errors']) && is_array($data['errors']) && count($data['errors']) > 0;
if ($httpCode >= 200 && $httpCode < 300 && !$hasErrors) {
    $encoded = json_encode($data);
    $savedInDb = false;

    if ($pdo !== null && $encoded !== false) {
        try {
            $upsert = $pdo->prepare(
                'INSERT INTO api_cache (cache_key, payload, expires_at) VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE payload = VALUES(payload), expires_at = VALUES(expires_at)'
            );
            $upsert->execute([$cacheHash, $encoded, $now + $ttl]);
            $savedInDb = true;
        } catch (Throwable $e) {
            $savedInDb = false;
        }
    }

    if (!$savedInDb && $encoded !== false) {
        if (!is_dir($cacheDir)) {
            @mkdir($cacheDir, 0755, true);
        }
        @file_put_contents($cacheFile, $encoded, LOCK_EX);
    }
}

logApiUsage($pdo, $targetPath, false, $httpCode ?: 200, $startedAt);
http_response_code($httpCode ?: 200);
echo json_encode($data);
