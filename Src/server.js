const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
}

const db = require('./config/database');
const enumsConfig = require('./config/enums');
const { iniciarSchedulerReset, pararSchedulerReset, executarResetDiario } = require('./config/scheduler');
const postgresController = require('./controllers/postgresController');
const mongoController = require('./controllers/mongoController');

const app = express();
const PORT = process.env.PORT || 3000;
const publicPath = path.join(__dirname, 'public');

app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));
app.use(express.static(publicPath));

// ─── Rate Limit simples em memória para rotas /api/ ──────────────────────────
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 120);
const rateLimitMap = new Map();

function rateLimiter(req, res, next) {
    const agora = Date.now();
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const registro = rateLimitMap.get(ip);

    if (!registro || agora - registro.inicio >= RATE_LIMIT_WINDOW_MS) {
        rateLimitMap.set(ip, { inicio: agora, count: 1 });
        return next();
    }

    registro.count += 1;
    if (registro.count > RATE_LIMIT_MAX) {
        return res.status(429).json({
            status: 'erro',
            mensagem: 'Muitas requisições. Tente novamente em instantes.'
        });
    }

    return next();
}

// Limpeza periódica para evitar acúmulo de IPs em memória
const rateLimitCleanup = setInterval(() => {
    const agora = Date.now();
    for (const [ip, registro] of rateLimitMap.entries()) {
        if (agora - registro.inicio >= RATE_LIMIT_WINDOW_MS) {
            rateLimitMap.delete(ip);
        }
    }
}, RATE_LIMIT_WINDOW_MS);
if (typeof rateLimitCleanup.unref === 'function') rateLimitCleanup.unref();

// ─── Healthcheck e Rotas Principais ──────────────────────────────────────────

app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/', (req, res) => res.sendFile(path.join(publicPath, 'index.html')));

app.use('/api', rateLimiter);

// ─── Reset Manual Protegido (para cron externo em hospedagens que hibernam) ──

app.post('/api/admin/reset', async (req, res) => {
    const tokenConfigurado = process.env.RESET_TOKEN;
    if (!tokenConfigurado) {
        return res.status(503).json({
            status: 'erro',
            mensagem: 'RESET_TOKEN não configurado no servidor.'
        });
    }

    const headerToken = req.get('x-reset-token') || '';
    const bearer = req.get('authorization') || '';
    const tokenRecebido = headerToken || (bearer.startsWith('Bearer ') ? bearer.slice(7).trim() : '');

    const bufA = Buffer.from(tokenConfigurado);
    const bufB = Buffer.from(tokenRecebido);
    const valido = bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);

    if (!valido) {
        return res.status(401).json({ status: 'erro', mensagem: 'Não autorizado.' });
    }

    await executarResetDiario();
    res.json({ status: 'sucesso', mensagem: 'Reset dos bancos executado.' });
});

// ─── Enums (Validações de Campo) ──────────────────────────────────────────────

app.get('/api/enums', (req, res) => {
    try {
        const enums = enumsConfig.getEnumsFormatados();
        res.json({
            status: 'sucesso',
            enums: enums
        });
    } catch (err) {
        res.status(500).json({ status: 'erro', mensagem: 'Erro ao obter enums.' });
    }
});

// ─── Rotas por Banco de Dados ────────────────────────────────────────────────

app.use('/api/postgres', postgresController);
app.use('/api/mongo', mongoController);

// ─── Tratamento Global de Erros ──────────────────────────────────────────────

app.use((err, req, res, next) => {
    if (err && err.type === 'entity.too.large') {
        return res.status(413).json({ status: 'erro', mensagem: 'Payload excede o limite permitido (100kb).' });
    }
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({ status: 'erro', mensagem: 'JSON inválido no corpo da requisição.' });
    }
    console.error('[server] Erro não tratado:', err);
    return res.status(500).json({ status: 'erro', mensagem: 'Erro interno do servidor.' });
});

if (require.main === module) {
    const server = app.listen(PORT, () => {
        console.log(`Servidor rodando em http://localhost:${PORT}`);
        iniciarSchedulerReset();
    });

    let encerrando = false;
    const encerrarGraciosamente = async (sinal) => {
        if (encerrando) return;
        encerrando = true;
        console.log(`[server] Sinal ${sinal} recebido. Encerrando conexões...`);

        pararSchedulerReset();
        clearInterval(rateLimitCleanup);

        const timeout = setTimeout(() => {
            console.error('[server] Timeout ao encerrar conexões. Forçando saída.');
            process.exit(1);
        }, 10000);
        if (typeof timeout.unref === 'function') timeout.unref();

        server.close(async () => {
            await db.fecharConexoes();
            clearTimeout(timeout);
            console.log('[server] Conexões encerradas com sucesso.');
            process.exit(0);
        });
    };

    process.on('SIGINT', () => encerrarGraciosamente('SIGINT'));
    process.on('SIGTERM', () => encerrarGraciosamente('SIGTERM'));
}

module.exports = app;
