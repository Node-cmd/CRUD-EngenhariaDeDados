const express = require('express');
const db = require('../config/database');

const usuarioRepo   = require('../repositories/mongo/usuarioRepo');
const cursoRepo     = require('../repositories/mongo/cursoRepo');
const estudanteRepo = require('../repositories/mongo/estudanteRepo');
const vinculoRepo   = require('../repositories/mongo/vinculoRepo');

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
        await db.conectarMongo();
        next();
    } catch (err) {
        erro(res, err);
    }
}

// ─── Normalização de dados do Mongo para o formato esperado pelo front ───────

function normalizarListaMongo(lista, entidade) {
    if (!Array.isArray(lista)) return lista;
    return lista.map(item => {
        const obj = item.toObject ? item.toObject() : { ...item };
        if (entidade === 'usuario') {
            return {
                cpf:             obj.cpf,
                nome:            obj.nome,
                data_nascimento: obj.dataNascimento,
                email:           obj.email || [],
                telefone:        obj.telefone || [],
                login:           obj.login
            };
        }
        if (entidade === 'curso') {
            return {
                idCurso: String(obj._id),
                nome:    obj.nome,
                grau:    obj.grau,
                turno:   obj.turno,
                campus:  obj.campus,
                nivel:   obj.nivel
            };
        }
        if (entidade === 'estudante') {
            const u = obj.usuario || {};
            const vinc = obj.vinculoAtivo || null;
            return {
                mat_estudante:   obj.matricula,
                matricula:       obj.matricula,
                cpf:             u.cpf || obj.cpf,
                nome:            u.nome || obj.nome,
                login:           u.login || '',
                data_nascimento: u.dataNascimento || null,
                email:           u.email    || [],
                telefone:        u.telefone || [],
                mc:              obj.mc,
                ano_ingresso:    obj.anoIngresso,
                anoIngresso:     obj.anoIngresso,
                idVinculo:       vinc ? vinc.idVinculo : null,
                curso:           vinc ? vinc.curso     : null,
                idCurso:         vinc ? vinc.curso     : null,
                nome_curso:      vinc ? vinc.nomeCurso : null,
                status:          vinc ? vinc.status    : null
            };
        }
        if (entidade === 'vinculo') {
            const est = obj.estudante || {};
            const u   = est.usuario  || {};
            const cur = obj.curso    || {};
            return {
                idVinculo:      String(obj._id),
                mat_estudante:  est.matricula || '',
                nome_estudante: u.nome || '',
                curso:          String(cur._id || ''),
                nome_curso:     cur.nome || '',
                data_entrada:   obj.dataIngresso,
                status:         obj.status,
                data_saida:     obj.dataSaida
            };
        }
        return obj;
    });
}

// ─── Conexão e Status ────────────────────────────────────────────────────────

router.post('/conectar', async (req, res) => {
    try {
        await db.conectarMongo();
        res.json({
            status: 'sucesso',
            mensagem: 'Conectado ao MongoDB com sucesso.',
            tipo: 'mongo'
        });
    } catch (err) {
        res.status(503).json({
            status: 'erro',
            mensagem: 'Erro de conexão com MongoDB: ' + err.message
        });
    }
});

router.get('/status', (req, res) => {
    res.json({ tipo: 'mongo', ativo: db.mongoAtivo() });
});

// Middleware garante conexão ativa para as rotas CRUD abaixo
router.use(garantirConexao);

// ─── CRUD de Usuários ────────────────────────────────────────────────────────

router.get('/usuario', async (req, res) => {
    try {
        const dados = await usuarioRepo.listarTodos();
        res.json(normalizarListaMongo(dados, 'usuario'));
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
        res.json(normalizarListaMongo(dados, 'curso'));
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
        res.json(normalizarListaMongo(dados, 'estudante'));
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
        res.json(normalizarListaMongo(dados, 'vinculo'));
    } catch (err) { erro(res, err); }
});

router.post('/vinculo', async (req, res) => {
    try {
        const est = await estudanteRepo.buscarPorMatricula(req.body.mat_estudante || req.body.matricula);
        const cur = await cursoRepo.buscarPorId(req.body.curso || req.body.idCurso);
        await vinculoRepo.inserir({
            estudanteId:  String(est._id),
            cursoId:      String(cur._id),
            dataIngresso: req.body.data_entrada || req.body.dataIngresso || null,
            status:       req.body.status || 'Ativo',
            dataSaida:    req.body.data_saida || req.body.dataSaida || null
        });
        res.json({ status: 'sucesso', mensagem: 'Vínculo inserido!' });
    } catch (err) { erro(res, err); }
});

router.put('/vinculo/:id', async (req, res) => {
    try {
        await vinculoRepo.atualizar({
            idVinculo:    req.params.id,
            cursoId:      req.body.curso || req.body.idCurso || undefined,
            status:       req.body.status,
            dataIngresso: req.body.data_entrada || req.body.dataIngresso || undefined,
            dataSaida:    req.body.data_saida   || req.body.dataSaida   || undefined
        });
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
