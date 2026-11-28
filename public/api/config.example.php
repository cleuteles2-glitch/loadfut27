<?php
// Configuração da API-Football, Gemini AI e Banco MySQL para hospedagem HostGator
// Copie este arquivo para config.php e preencha com suas credenciais reais.
// Acesso direto bloqueado via .htaccess
return [
    'base_url'       => 'https://v3.football.api-sports.io',
    'api_key'        => 'SUA_API_FOOTBALL_KEY',
    'gemini_api_key' => 'SUA_GEMINI_API_KEY',
    'db' => [
        'host'     => 'localhost',
        'dbname'   => 'seu_banco',
        'username' => 'seu_usuario',
        'password' => 'sua_senha',
        'charset'  => 'utf8mb4',
    ],
];
