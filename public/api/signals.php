<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

require_once __DIR__ . '/db.php';

try {
    $pdo = getLoadfutPdo();
    $user = getAuthenticatedUser($pdo);
    $userId = $user['id'] ?? null;

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        if ($userId !== null) {
            $stmt = $pdo->prepare(
                'SELECT id, fixture_id AS fixtureId, match_label AS matchLabel, league_name AS leagueName,
                        market, selection, odd, bookmaker, result, created_at AS createdAt
                 FROM radar_signals
                 WHERE user_id = ? OR user_id IS NULL
                 ORDER BY created_at DESC
                 LIMIT 200'
            );
            $stmt->execute([$userId]);
        } else {
            $stmt = $pdo->query(
                'SELECT id, fixture_id AS fixtureId, match_label AS matchLabel, league_name AS leagueName,
                        market, selection, odd, bookmaker, result, created_at AS createdAt
                 FROM radar_signals
                 WHERE user_id IS NULL
                 ORDER BY created_at DESC
                 LIMIT 200'
            );
        }

        echo json_encode([
            'ok'      => true,
            'signals' => $stmt->fetchAll(),
        ]);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input') ?: '{}', true);
        if (!is_array($body)) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'JSON inválido']);
            exit;
        }

        $action = (string)($body['action'] ?? 'create');

        if ($action === 'update_result') {
            $id = (string)($body['id'] ?? '');
            $result = (string)($body['result'] ?? 'Pendente');
            $allowed = ['Pendente', 'Green', 'Red', 'Void'];
            if ($id === '' || !in_array($result, $allowed, true)) {
                http_response_code(422);
                echo json_encode(['ok' => false, 'error' => 'Dados inválidos']);
                exit;
            }
            $stmt = $pdo->prepare('UPDATE radar_signals SET result = ? WHERE id = ?');
            $stmt->execute([$result, $id]);
            echo json_encode(['ok' => true]);
            exit;
        }

        $id = (string)($body['id'] ?? ('sig-' . bin2hex(random_bytes(6))));
        $fixtureId = (string)($body['fixtureId'] ?? '');
        $matchLabel = (string)($body['matchLabel'] ?? '');
        $leagueName = (string)($body['leagueName'] ?? '');
        $market = (string)($body['market'] ?? '');
        $selection = (string)($body['selection'] ?? '');
        $odd = (float)($body['odd'] ?? 0);
        $bookmaker = (string)($body['bookmaker'] ?? 'API-Football');

        if ($matchLabel === '' || $market === '' || $odd <= 1) {
            http_response_code(422);
            echo json_encode(['ok' => false, 'error' => 'Sinal incompleto']);
            exit;
        }

        $stmt = $pdo->prepare(
            'INSERT INTO radar_signals
             (id, user_id, fixture_id, match_label, league_name, market, selection, odd, bookmaker, result, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE odd = VALUES(odd)'
        );
        $stmt->execute([
            $id,
            $userId,
            $fixtureId,
            $matchLabel,
            $leagueName,
            $market,
            $selection,
            $odd,
            $bookmaker,
            'Pendente',
            date('Y-m-d H:i:s'),
        ]);

        echo json_encode(['ok' => true, 'id' => $id]);
        exit;
    }

    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Método não permitido']);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Erro interno: ' . $e->getMessage()]);
}
