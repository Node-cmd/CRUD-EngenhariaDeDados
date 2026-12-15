const express = require('express');
const db = require('../config/database');

const usuarioRepo   = require('../repositories/rds/usuarioRepo');
const cursoRepo     = require('../repositories/rds/cursoRepo');
const estudanteRepo = require('../repositories/rds/estudanteRepo');
const vinculoRepo   = require('../repositories/rds/vinculoRepo');

const router = express.Router();

function statusCode(mensagem) {
    return mensagem && /Nenhum banco|connect|não está conectado/i.test(mensagem) ? 503 : 500;
}

function erro(res, err) {
    res.status(statusCode(err.message)).json({
        status: 'erro',
        mensagem: err.message || 'Erro inesperado.'
    });
}

async function garantirConexao(req, res, next) {
    try {
        await db.conectarPostgres();
        next();
    } catch (err) {
        erro(res, err);
    }
}

// ─── Conexão e Status ────────────────────────────────────────────────────────

router.post('/conectar', async (req, res) => {
    try {
        await db.conectarPostgres();
        res.json({
            status: 'sucesso',
            mensagem: 'Conectado ao PostgreSQL (AWS RDS) com sucesso.',
            tipo: 'postgres'
        });
    } catch (err) {
        res.status(503).json({
            status: 'erro',
            mensagem: 'Erro de conexão com PostgreSQL: ' + err.message
        });
    }
});

router.get('/status', (req, res) => {
    res.json({ tipo: 'postgres', ativo: db.postgresAtivo() });
});

// Middleware garante conexão ativa para as rotas CRUD abaixo
router.use(garantirConexao);

// ─── CRUD de Usuários ────────────────────────────────────────────────────────

router.get('/usuario', async (req, res) => {
    try {
        const dados = await usuarioRepo.listarTodos();
        res.json(dados);
    } catch (err) { erro(res, err); }
});

router.post('/usuario', async (req, res) => {
    try {
        await usuarioRepo.inserir(req.body);
        res.json({ status: 'sucesso', mensagem: 'Usuário inserido!' });
    } catch (err) { erro(res, err); }
});

router.put('/usuario/:cpf', async (req, res) => {
    try {
        await usuarioRepo.atualizar({ ...req.body, cpf: req.params.cpf });
        res.json({ status: 'sucesso', mensagem: 'Usuário atualizado!' });
    } catch (err) { erro(res, err); }
});

router.delete('/usuario/:cpf', async (req, res) => {
    try {
        await usuarioRepo.deletar(req.params.cpf);
        res.json({ status: 'sucesso', mensagem: 'Usuário removido!' });
    } catch (err) { erro(res, err); }
});

// ─── CRUD de Cursos ──────────────────────────────────────────────────────────

router.get('/curso', async (req, res) => {
    try {
        const dados = await cursoRepo.listarTodos();
        res.json(dados);
    } catch (err) { erro(res, err); }
});

router.post('/curso', async (req, res) => {
    try {
        await cursoRepo.inserir(req.body);
        res.json({ status: 'sucesso', mensagem: 'Curso inserido!' });
    } catch (err) { erro(res, err); }
});

router.put('/curso/:id', async (req, res) => {
    try {
        await cursoRepo.atualizar({ ...req.body, idCurso: req.params.id });
        res.json({ status: 'sucesso', mensagem: 'Curso atualizado!' });
    } catch (err) { erro(res, err); }
});

router.delete('/curso/:id', async (req, res) => {
    try {
        await cursoRepo.deletar(req.params.id);
        res.json({ status: 'sucesso', mensagem: 'Curso removido!' });
    } catch (err) { erro(res, err); }
});

// ─── CRUD de Estudantes ──────────────────────────────────────────────────────

router.get('/estudante', async (req, res) => {
    try {
        const dados = await estudanteRepo.listarTodos();
        res.json(dados);
    } catch (err) { erro(res, err); }
});

router.post('/estudante', async (req, res) => {
    try {
        const criado = await estudanteRepo.inserir(req.body);
        res.json({ status: 'sucesso', mensagem: 'Estudante inserido!', matricula: criado.matricula });
    } catch (err) { erro(res, err); }
});

router.put('/estudante/:mat', async (req, res) => {
    try {
        await estudanteRepo.atualizar({ ...req.body, matricula: req.params.mat });
        res.json({ status: 'sucesso', mensagem: 'Estudante atualizado!' });
    } catch (err) { erro(res, err); }
});

router.delete('/estudante/:mat', async (req, res) => {
    try {
        await estudanteRepo.deletar(req.params.mat);
        res.json({ status: 'sucesso', mensagem: 'Estudante removido!' });
    } catch (err) { erro(res, err); }
});

// ─── CRUD de Vínculos ────────────────────────────────────────────────────────

router.get('/vinculo', async (req, res) => {
    try {
        const dados = await vinculoRepo.listarTodos();
        res.json(dados);
    } catch (err) { erro(res, err); }
});

router.post('/vinculo', async (req, res) => {
    try {
        await vinculoRepo.inserir(req.body);
        res.json({ status: 'sucesso', mensagem: 'Vínculo inserido!' });
    } catch (err) { erro(res, err); }
});

router.put('/vinculo/:id', async (req, res) => {
    try {
        await vinculoRepo.atualizar({ ...req.body, idVinculo: req.params.id });
        res.json({ status: 'sucesso', mensagem: 'Vínculo atualizado!' });
    } catch (err) { erro(res, err); }
});

router.delete('/vinculo/:id', async (req, res) => {
    try {
        await vinculoRepo.deletar(req.params.id);
        res.json({ status: 'sucesso', mensagem: 'Vínculo removido!' });
    } catch (err) { erro(res, err); }
});

module.exports = router;
