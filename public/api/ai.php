<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Método não permitido']);
    exit;
}

require_once __DIR__ . '/db.php';

try {
    $pdo = getLoadfutPdo();
    $user = getAuthenticatedUser($pdo);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Erro ao validar sessão do usuário']);
    exit;
}

if ($user === null) {
    http_response_code(401);
    echo json_encode(['ok' => false, 'error' => 'Faça login para usar o Loadfut A.I.']);
    exit;
}

$config = file_exists(__DIR__ . '/config.php') ? require __DIR__ . '/config.php' : [];
$geminiKey = trim((string)($config['gemini_api_key'] ?? ''));

if ($geminiKey === '') {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'GEMINI_API_KEY não configurada em api/config.php']);
    exit;
}

$body = json_decode(file_get_contents('php://input') ?: '{}', true);
if (!is_array($body)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'JSON inválido']);
    exit;
}

$prompt = trim((string)($body['prompt'] ?? ''));
$context = $body['context'] ?? null;

if ($prompt === '') {
    http_response_code(422);
    echo json_encode(['ok' => false, 'error' => 'Prompt vazio']);
    exit;
}

if (strlen($prompt) > 4000) {
    http_response_code(422);
    echo json_encode(['ok' => false, 'error' => 'Prompt muito longo (máximo 4000 caracteres)']);
    exit;
}

$systemInstruction = "Você é o Loadfut A.I., analista profissional de futebol e apostas pré-live e in-live. "
    . "Responda sempre em português do Brasil, de forma objetiva, tática e direta. "
    . "REGRA CRÍTICA: use EXCLUSIVAMENTE os dados reais fornecidos no contexto JSON abaixo (jogos, placares, minutos, estatísticas, odds). "
    . "Nunca invente placares, jogadores ou estatísticas que não estejam no contexto. "
    . "Quando houver jogos in-live filtrados nos mercados de Gols (ex.: favorito perdendo no HT, Over 1.5 FT) ou Escanteios, destaque claramente a partida, o gatilho encontrado, a leitura tática e o mercado sugerido.";

$userText = $prompt;
if ($context !== null) {
    $userText .= "\n\n[DADOS REAIS DO SISTEMA LOADFUT]\n" . json_encode($context, JSON_UNESCAPED_UNICODE);
}

$payload = json_encode([
    'systemInstruction' => [
        'parts' => [['text' => $systemInstruction]],
    ],
    'contents' => [
        [
            'role'  => 'user',
            'parts' => [['text' => $userText]],
        ],
    ],
    'generationConfig' => [
        'temperature'     => 0.4,
        'maxOutputTokens' => 1024,
    ],
]);

$models = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash'];
$lastHttpCode = 502;
$lastError = 'Erro desconhecido';

foreach ($models as $model) {
    $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";

    $ch = curl_init($endpoint);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_TIMEOUT        => 15,
        CURLOPT_POSTFIELDS     => $payload,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'x-goog-api-key: ' . $geminiKey,
        ],
    ]);

    $resp = curl_exec($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr = curl_error($ch);
    curl_close($ch);

    if ($resp === false) {
        $lastHttpCode = 502;
        $lastError = 'Erro cURL Gemini: ' . $curlErr;
        continue;
    }

    $decoded = json_decode((string)$resp, true);
    if ($httpCode >= 200 && $httpCode < 300 && is_array($decoded)) {
        $reply = $decoded['candidates'][0]['content']['parts'][0]['text'] ?? '';
        echo json_encode([
            'ok'    => true,
            'model' => $model,
            'reply' => $reply,
        ]);
        exit;
    }

    $lastHttpCode = $httpCode ?: 502;
    $lastError = 'Erro Gemini API: ' . ($decoded['error']['message'] ?? ('HTTP ' . $httpCode));

    if (!in_array($httpCode, [404, 429, 500, 503], true)) {
        break;
    }
}

http_response_code($lastHttpCode);
echo json_encode(['ok' => false, 'error' => $lastError]);
