<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

require_once __DIR__ . '/db.php';

try {
    $pdo = getLoadfutPdo();

    $summaryStmt = $pdo->query(
        'SELECT
            COUNT(*) AS total,
            COALESCE(SUM(cache_hit), 0) AS cacheHits,
            COALESCE(SUM(1 - cache_hit), 0) AS upstreamCalls,
            COALESCE(ROUND(AVG(duration_ms)), 0) AS avgDurationMs
         FROM api_usage_log
         WHERE DATE(created_at) = CURDATE()'
    );
    $summary = $summaryStmt->fetch() ?: [
        'total' => 0,
        'cacheHits' => 0,
        'upstreamCalls' => 0,
        'avgDurationMs' => 0,
    ];

    $total = (int)$summary['total'];
    $cacheHits = (int)$summary['cacheHits'];
    $upstreamCalls = (int)$summary['upstreamCalls'];
    $hitRate = $total > 0 ? round(($cacheHits / $total) * 100, 1) : 0.0;

    $topStmt = $pdo->query(
        'SELECT
            endpoint,
            COUNT(*) AS total,
            COALESCE(SUM(cache_hit), 0) AS cacheHits,
            COALESCE(SUM(1 - cache_hit), 0) AS upstreamCalls
         FROM api_usage_log
         WHERE DATE(created_at) = CURDATE()
         GROUP BY endpoint
         ORDER BY total DESC
         LIMIT 5'
    );
    $topEndpoints = array_map(static function ($row) {
        return [
            'endpoint'      => (string)$row['endpoint'],
            'total'         => (int)$row['total'],
            'cacheHits'     => (int)$row['cacheHits'],
            'upstreamCalls' => (int)$row['upstreamCalls'],
        ];
    }, $topStmt->fetchAll());

    echo json_encode([
        'ok'           => true,
        'driver'       => 'mysql',
        'today'        => [
            'total'         => $total,
            'cacheHits'     => $cacheHits,
            'upstreamCalls' => $upstreamCalls,
            'hitRate'       => $hitRate,
            'avgDurationMs' => (int)$summary['avgDurationMs'],
        ],
        'topEndpoints' => $topEndpoints,
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'ok'    => false,
        'error' => 'Erro ao consultar métricas de uso: ' . $e->getMessage(),
    ]);
}
