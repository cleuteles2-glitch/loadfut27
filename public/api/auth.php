<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

require_once __DIR__ . '/db.php';

function setSessionCookie(string $token, int $expiresAt): void {
    $isHttps = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    setcookie('loadfut_session', $token, [
        'expires'  => $expiresAt,
        'path'     => '/',
        'secure'   => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

try {
    $pdo = getLoadfutPdo();

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $user = getAuthenticatedUser($pdo);
        echo json_encode([
            'ok'            => true,
            'driver'        => 'mysql',
            'authenticated' => $user !== null,
            'user'          => $user,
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

        $action = (string)($body['action'] ?? '');

        if ($action === 'register') {
            $name = trim((string)($body['name'] ?? ''));
            $email = strtolower(trim((string)($body['email'] ?? '')));
            $password = (string)($body['password'] ?? '');

            if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6) {
                http_response_code(422);
                echo json_encode(['ok' => false, 'error' => 'Preencha nome, email válido e senha com mínimo de 6 caracteres.']);
                exit;
            }

            $check = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
            $check->execute([$email]);
            if ($check->fetch()) {
                http_response_code(409);
                echo json_encode(['ok' => false, 'error' => 'Este email já está cadastrado.']);
                exit;
            }

            $userId = 'usr-' . bin2hex(random_bytes(8));
            $plan = 'admin';
            $hash = password_hash($password, PASSWORD_DEFAULT);
            $pdo->prepare('INSERT INTO users (id, name, email, password_hash, plan, created_at) VALUES (?, ?, ?, ?, ?, ?)')
                ->execute([$userId, $name, $email, $hash, $plan, date('Y-m-d H:i:s')]);

            $token = bin2hex(random_bytes(32));
            $expiresAt = time() + (30 * 24 * 60 * 60);
            $pdo->prepare('INSERT INTO user_sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
                ->execute([$token, $userId, $expiresAt]);
            setSessionCookie($token, $expiresAt);

            echo json_encode([
                'ok'            => true,
                'authenticated' => true,
                'user'          => ['id' => $userId, 'name' => $name, 'email' => $email, 'plan' => $plan],
            ]);
            exit;
        }

        if ($action === 'login') {
            $email = strtolower(trim((string)($body['email'] ?? '')));
            $password = (string)($body['password'] ?? '');

            $stmt = $pdo->prepare('SELECT id, name, email, plan, password_hash FROM users WHERE email = ? LIMIT 1');
            $stmt->execute([$email]);
            $row = $stmt->fetch();

            if (!$row || !password_verify($password, (string)$row['password_hash'])) {
                http_response_code(401);
                echo json_encode(['ok' => false, 'error' => 'Email ou senha incorretos.']);
                exit;
            }

            $token = bin2hex(random_bytes(32));
            $expiresAt = time() + (30 * 24 * 60 * 60);
            $pdo->prepare('INSERT INTO user_sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
                ->execute([$token, $row['id'], $expiresAt]);
            setSessionCookie($token, $expiresAt);

            echo json_encode([
                'ok'            => true,
                'authenticated' => true,
                'user'          => [
                    'id'    => $row['id'],
                    'name'  => $row['name'],
                    'email' => $row['email'],
                    'plan'  => $row['plan'] ?? 'admin',
                ],
            ]);
            exit;
        }

        if ($action === 'logout') {
            $token = (string)($_COOKIE['loadfut_session'] ?? '');
            if ($token !== '') {
                $pdo->prepare('DELETE FROM user_sessions WHERE token = ?')->execute([$token]);
            }
            setSessionCookie('', time() - 3600);
            echo json_encode(['ok' => true, 'authenticated' => false, 'user' => null]);
            exit;
        }

        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Ação inválida']);
        exit;
    }

    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Método não permitido']);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Erro interno: ' . $e->getMessage()]);
}
