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
    const database = process.env.PG_DATABASE;
    const port = Number(process.env.PG_PORT || 5432);
    const useSsl = process.env.PG_SSL !== 'false';
    const rejectUnauthorized = process.env.PG_SSL_REJECT_UNAUTHORIZED === 'true';

    if (!user || !password) {
        throw new Error('Usuário e senha são obrigatórios para conexão PostgreSQL (PG_USER / PG_PASSWORD).');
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

    const database = process.env.MONGO_DATABASE;
    const authSource = process.env.MONGO_AUTH_SOURCE || 'admin';

    if (!user || !password || !host) {
        throw new Error('Usuário, senha e host são obrigatórios para conexão MongoDB (MONGO_USER / MONGO_PASSWORD / MONGO_HOST).');
    }

    if (!database) {
        throw new Error('Nome do banco MongoDB é obrigatório para conexão (MONGO_DATABASE).');
    }

    const encodedUser = encodeURIComponent(user);
    const encodedPassword = encodeURIComponent(password);
    const trimmedHost = host.trim();
    const uri = `mongodb://${encodedUser}:${encodedPassword}@${trimmedHost}/${database}?authSource=${encodeURIComponent(authSource)}`;

    mongoPromise = (async () => {
        await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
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

module.exports = {
    conectarPostgres,
    getPostgresPool,
    postgresAtivo,
    resetarPostgres,
    conectarMongo,
    mongoAtivo,
    resetarMongo,
    verificarPostgres
};
