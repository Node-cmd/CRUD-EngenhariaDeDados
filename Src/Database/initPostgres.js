const fs = require('fs');
const path = require('path');

const SQL_DUMP_PATH = path.join(__dirname, 'universidade-dump-engdados.sql');

function carregarSqlDump() {
    const sql = fs.readFileSync(SQL_DUMP_PATH, 'utf8');
    // Garante execução segura em bancos vazios onde o schema ainda não existe
    return sql.replace(
        /DROP\s+SCHEMA\s+universidade\s+CASCADE\s*;/i,
        'DROP SCHEMA IF EXISTS universidade CASCADE;'
    );
}

async function esquemaExiste(pool) {
    const res = await pool.query(`
        SELECT EXISTS (
            SELECT 1
            FROM information_schema.tables
            WHERE table_schema = 'universidade'
              AND table_name = 'usuario'
        ) AS existe;
    `);
    return Boolean(res.rows[0]?.existe);
}

/**
 * Recria o schema `universidade` do zero com todas as tabelas, tipos e dados de exemplo.
 * Pode ser chamada diretamente por um scheduler para resetar o banco vitrine.
 */
async function resetarBancoPostgres(pool) {
    const sql = carregarSqlDump();
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('COMMIT');
        console.log('✓ Schema PostgreSQL "universidade" instanciado/resetado com sucesso.');
    } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Falha ao instanciar esquema PostgreSQL: ${err.message}`);
    } finally {
        client.release();
    }
}

/**
 * Verifica se o schema já existe; caso não exista (ou se forcarReset = true),
 * executa o dump SQL completo.
 */
async function garantirEsquemaPostgres(pool, { forcarReset = false } = {}) {
    if (forcarReset || !(await esquemaExiste(pool))) {
        await resetarBancoPostgres(pool);
        return { inicializado: true };
    }
    return { inicializado: false };
}

module.exports = {
    esquemaExiste,
    resetarBancoPostgres,
    garantirEsquemaPostgres
};
