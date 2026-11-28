<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

require_once __DIR__ . '/db.php';

function fetchScopedBankrollPayload(PDO $pdo, ?string $userId): array {
    if ($userId !== null) {
        $stmtBk = $pdo->prepare('SELECT id, name, initial_capital, created_at FROM bankrolls WHERE user_id = ? ORDER BY created_at DESC');
        $stmtBk->execute([$userId]);
        $bankrollsRaw = $stmtBk->fetchAll();

        $stmtBets = $pdo->prepare('SELECT id, bankroll_id, match_label, market, odd, stake, status, created_at FROM bets WHERE user_id = ? ORDER BY created_at DESC');
        $stmtBets->execute([$userId]);
        $betsRaw = $stmtBets->fetchAll();
    } else {
        $bankrollsRaw = $pdo->query('SELECT id, name, initial_capital, created_at FROM bankrolls WHERE user_id IS NULL ORDER BY created_at DESC')->fetchAll();
        $betsRaw = $pdo->query('SELECT id, bankroll_id, match_label, market, odd, stake, status, created_at FROM bets WHERE user_id IS NULL ORDER BY created_at DESC')->fetchAll();
    }

    $bankrolls = array_map(static fn(array $r): array => [
        'id'             => $r['id'],
        'name'           => $r['name'],
        'initialCapital' => (float)$r['initial_capital'],
        'createdAt'      => $r['created_at'],
    ], $bankrollsRaw);

    $bets = array_map(static fn(array $r): array => [
        'id'         => $r['id'],
        'bankrollId' => $r['bankroll_id'],
        'matchLabel' => $r['match_label'],
        'market'     => $r['market'],
        'odd'        => (float)$r['odd'],
        'stake'      => (float)$r['stake'],
        'status'     => $r['status'],
        'createdAt'  => $r['created_at'],
    ], $betsRaw);

    return [
        'ok'        => true,
        'driver'    => 'mysql',
        'scoped'    => $userId !== null ? 'user' : 'guest',
        'bankrolls' => $bankrolls,
        'bets'      => $bets,
    ];
}

try {
    $pdo = getLoadfutPdo();
    $user = getAuthenticatedUser($pdo);
    $userId = $user['id'] ?? null;

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        echo json_encode(fetchScopedBankrollPayload($pdo, $userId));
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $rawBody = file_get_contents('php://input');
        $body = json_decode($rawBody ?: '{}', true);
        if (!is_array($body)) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'JSON inválido']);
            exit;
        }

        $action = (string)($body['action'] ?? '');
        $nowSql = date('Y-m-d H:i:s');

        if ($action === 'create_bankroll') {
            $id = (string)($body['id'] ?? ('bk-' . time()));
            $name = trim((string)($body['name'] ?? ''));
            $capital = (float)($body['initialCapital'] ?? 0);
            if ($name === '' || $capital <= 0) {
                http_response_code(422);
                echo json_encode(['ok' => false, 'error' => 'Dados da banca inválidos']);
                exit;
            }
            $stmt = $pdo->prepare('INSERT INTO bankrolls (id, user_id, name, initial_capital, created_at) VALUES (?, ?, ?, ?, ?)');
            $stmt->execute([$id, $userId, $name, $capital, $nowSql]);
        } elseif ($action === 'delete_bankroll') {
            $id = (string)($body['id'] ?? '');
            if ($userId !== null) {
                $pdo->prepare('DELETE FROM bets WHERE bankroll_id = ? AND user_id = ?')->execute([$id, $userId]);
                $pdo->prepare('DELETE FROM bankrolls WHERE id = ? AND user_id = ?')->execute([$id, $userId]);
            } else {
                $pdo->prepare('DELETE FROM bets WHERE bankroll_id = ? AND user_id IS NULL')->execute([$id]);
                $pdo->prepare('DELETE FROM bankrolls WHERE id = ? AND user_id IS NULL')->execute([$id]);
            }
        } elseif ($action === 'create_bet') {
            $id = (string)($body['id'] ?? ('bet-' . time()));
            $bankrollId = (string)($body['bankrollId'] ?? '');
            $matchLabel = trim((string)($body['matchLabel'] ?? ''));
            $market = trim((string)($body['market'] ?? ''));
            $odd = (float)($body['odd'] ?? 0);
            $stake = (float)($body['stake'] ?? 0);
            $status = (string)($body['status'] ?? 'Pendente');
            if ($bankrollId === '' || $matchLabel === '' || $market === '' || $odd <= 1 || $stake <= 0) {
                http_response_code(422);
                echo json_encode(['ok' => false, 'error' => 'Dados da aposta inválidos']);
                exit;
            }
            if (!in_array($status, ['Pendente', 'Green', 'Red', 'Void'], true)) {
                $status = 'Pendente';
            }
            $stmt = $pdo->prepare('INSERT INTO bets (id, user_id, bankroll_id, match_label, market, odd, stake, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $stmt->execute([$id, $userId, $bankrollId, $matchLabel, $market, $odd, $stake, $status, $nowSql]);
        } elseif ($action === 'update_bet_status') {
            $id = (string)($body['id'] ?? '');
            $status = (string)($body['status'] ?? 'Pendente');
            if (!in_array($status, ['Pendente', 'Green', 'Red', 'Void'], true)) {
                http_response_code(422);
                echo json_encode(['ok' => false, 'error' => 'Status inválido']);
                exit;
            }
            if ($userId !== null) {
                $pdo->prepare('UPDATE bets SET status = ? WHERE id = ? AND user_id = ?')->execute([$status, $id, $userId]);
            } else {
                $pdo->prepare('UPDATE bets SET status = ? WHERE id = ? AND user_id IS NULL')->execute([$status, $id]);
            }
        } elseif ($action === 'delete_bet') {
            $id = (string)($body['id'] ?? '');
            if ($userId !== null) {
                $pdo->prepare('DELETE FROM bets WHERE id = ? AND user_id = ?')->execute([$id, $userId]);
            } else {
                $pdo->prepare('DELETE FROM bets WHERE id = ? AND user_id IS NULL')->execute([$id]);
            }
        }

        echo json_encode(fetchScopedBankrollPayload($pdo, $userId));
        exit;
    }

    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Método não permitido']);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'ok'    => false,
        'error' => 'Erro no banco de dados: ' . $e->getMessage(),
    ]);
}
