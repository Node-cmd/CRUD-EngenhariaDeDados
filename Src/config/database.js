const dns = require('dns');
const { Pool } = require('pg');
const mongoose = require('mongoose');
const { garantirEsquemaPostgres, resetarBancoPostgres } = require('../Database/initPostgres');
const { garantirSeedMongo, resetarBancoMongo } = require('../Database/initMongo');

let postgresPool = null;
let postgresPromise = null;
let mongoPromise = null;

function criarPoolPostgres(
    user = process.env.PG_USER,
    password = process.env.PG_PASSWORD,
    host = process.env.PG_HOST
) {
    const useSsl = process.env.PG_SSL !== 'false';
    const rejectUnauthorized = process.env.PG_SSL_REJECT_UNAUTHORIZED === 'true';
    const connectionString = process.env.DATABASE_URL && process.env.DATABASE_URL.trim();

    if (connectionString) {
        return new Pool({
            connectionString,
            ssl: useSsl ? { rejectUnauthorized } : false
        });
    }

    const database = process.env.PG_DATABASE;
    const port = Number(process.env.PG_PORT || 5432);

    if (!user || !password) {
        throw new Error('Configure DATABASE_URL (Neon/URI) ou PG_USER / PG_PASSWORD para conectar ao PostgreSQL.');
    }

    if (!host) {
        throw new Error('Host PostgreSQL é obrigatório para conexão (PG_HOST).');
    }

    if (!database) {
        throw new Error('Nome do banco PostgreSQL é obrigatório para conexão (PG_DATABASE).');
    }

    return new Pool({
        user,
        password,
        host,
        database,
        port,
        ssl: useSsl ? { rejectUnauthorized } : false
    });
}

async function conectarPostgres() {
    if (postgresPool) {
        await postgresPool.query('SELECT 1');
        return postgresPool;
    }

    if (postgresPromise) {
        return postgresPromise;
    }

    postgresPromise = (async () => {
        const pool = criarPoolPostgres();
        await pool.query('SELECT 1');
        await garantirEsquemaPostgres(pool);
        postgresPool = pool;
        return postgresPool;
    })();

    try {
        return await postgresPromise;
    } finally {
        postgresPromise = null;
    }
}

async function resetarPostgres() {
    const pool = postgresPool || (await conectarPostgres());
    await resetarBancoPostgres(pool);
}

function getPostgresPool() {
    if (!postgresPool) {
        throw new Error('PostgreSQL não está conectado.');
    }
    return postgresPool;
}

function postgresAtivo() {
    return !!postgresPool;
}

function montarUriMongo(user, password, host) {
    const uriEnv = process.env.MONGO_URI && process.env.MONGO_URI.trim();
    if (uriEnv) {
        return {
            uri: uriEnv,
            usarDbName: Boolean(process.env.MONGO_DATABASE)
        };
    }

    const database = process.env.MONGO_DATABASE;
    const authSource = process.env.MONGO_AUTH_SOURCE || 'admin';

    if (!user || !password || !host) {
        throw new Error('Configure MONGO_URI (Atlas) ou MONGO_USER / MONGO_PASSWORD / MONGO_HOST para conectar ao MongoDB.');
    }

    if (!database) {
        throw new Error('Nome do banco MongoDB é obrigatório para conexão (MONGO_DATABASE).');
    }

    const encodedUser = encodeURIComponent(user);
    const encodedPassword = encodeURIComponent(password);
    const trimmedHost = host.trim();

    return {
        uri: `mongodb://${encodedUser}:${encodedPassword}@${trimmedHost}/${database}?authSource=${encodeURIComponent(authSource)}`,
        usarDbName: false
    };
}

async function conectarMongo(
    user = process.env.MONGO_USER,
    password = process.env.MONGO_PASSWORD,
    host = process.env.MONGO_HOST
) {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    if (mongoPromise) {
        return mongoPromise;
    }

    const { uri, usarDbName } = montarUriMongo(user, password, host);
    const connectOptions = {
        serverSelectionTimeoutMS: 5000,
        ...(usarDbName ? { dbName: process.env.MONGO_DATABASE } : {})
    };

    mongoPromise = (async () => {
        try {
            await mongoose.connect(uri, connectOptions);
        } catch (err) {
            // No Windows/c-ares, o DNS padrão pode vir como 127.0.0.1 e recusar querySrv (mongodb+srv://)
            if (uri.startsWith('mongodb+srv://') && /querySrv/i.test(err.message)) {
                dns.setServers(['8.8.8.8', '1.1.1.1']);
                await mongoose.connect(uri, connectOptions);
            } else {
                throw err;
            }
        }
        await garantirSeedMongo();
        return mongoose.connection;
    })();

    try {
        return await mongoPromise;
    } finally {
        mongoPromise = null;
    }
}

async function resetarMongo() {
    if (mongoose.connection.readyState !== 1) {
        await conectarMongo();
    }
    await resetarBancoMongo();
}

function mongoAtivo() {
    return mongoose.connection.readyState === 1;
}

async function verificarPostgres() {
    if (!postgresPool) throw new Error('PostgreSQL não está conectado.');
    await postgresPool.query('SELECT 1');
}

async function fecharConexoes() {
    const tarefas = [];

    if (postgresPool) {
        const pool = postgresPool;
        postgresPool = null;
        tarefas.push(pool.end());
    }

    if (mongoose.connection.readyState !== 0) {
        tarefas.push(mongoose.disconnect());
    }

    await Promise.allSettled(tarefas);
}

module.exports = {
    conectarPostgres,
    getPostgresPool,
    postgresAtivo,
    resetarPostgres,
    conectarMongo,
    mongoAtivo,
    resetarMongo,
    verificarPostgres,
    fecharConexoes
};
