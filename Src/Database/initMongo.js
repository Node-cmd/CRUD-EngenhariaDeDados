const Usuario   = require('../models/mongo/usuario');
const Curso     = require('../models/mongo/curso');
const Estudante = require('../models/mongo/estudante');
const Vinculo   = require('../models/mongo/vinculo');

const SEED_CURSOS = [
    { codigo: 1, nome: 'Ciência da Computação',    grau: 'Bacharelado', turno: 'Vespertino', campus: 'São Cristóvão', nivel: 'Graduação' },
    { codigo: 2, nome: 'Sistemas de Informação',   grau: 'Bacharelado', turno: 'Noturno',    campus: 'São Cristóvão', nivel: 'Graduação' },
    { codigo: 3, nome: 'Sistemas de Informação',   grau: 'Bacharelado', turno: 'Matutino',   campus: 'Itabaiana',     nivel: 'Graduação' },
    { codigo: 4, nome: 'Engenharia de Computação', grau: 'Bacharelado', turno: 'Vespertino', campus: 'São Cristóvão', nivel: 'Graduação' },
    { codigo: 5, nome: 'Inteligência Artificial',  grau: 'Bacharelado', turno: 'Vespertino', campus: 'São Cristóvão', nivel: 'Graduação' }
];

const SEED_ESTUDANTES = [
    { cpf: '22222222201', nome: 'Steve Jobs',           dataNascimento: '1990-03-05', email: ['steve@email.com', 'steve@apple.com'], telefone: [], login: 'steve',   senha: 's1',  matricula: 'E101', mc: 7.0, anoIngresso: 2021, cursoCodigo: 3, status: 'Ativo' },
    { cpf: '22222222202', nome: 'Paul Bell',            dataNascimento: '1999-09-15', email: ['bell@email.com'],                     telefone: [], login: 'paul',    senha: 's2',  matricula: 'E102', mc: 8.3, anoIngresso: 2021, cursoCodigo: 2, status: 'Ativo' },
    { cpf: '22222222203', nome: 'Alan Turing',          dataNascimento: '1912-07-23', email: [],                                     telefone: [], login: 'alan',    senha: 's3',  matricula: 'E103', mc: 6.7, anoIngresso: 2021, cursoCodigo: 1, status: 'Ativo' },
    { cpf: '22222222204', nome: 'John Hopcroft',        dataNascimento: '1939-10-07', email: ['hopcroft@lfc.com'],                   telefone: [], login: 'john',    senha: 's4',  matricula: 'E104', mc: 0.0, anoIngresso: 2021, cursoCodigo: 4, status: 'Ativo' },
    { cpf: '22222222205', nome: 'Ada Lovelace',         dataNascimento: '1985-11-27', email: [],                                     telefone: [], login: 'ada',     senha: 's5',  matricula: 'E105', mc: 9.0, anoIngresso: 2022, cursoCodigo: 1, status: 'Ativo' },
    { cpf: '22222222206', nome: 'Grace Hooper',         dataNascimento: '1996-12-10', email: ['hooper@linguagens.com'],              telefone: [], login: 'grace',   senha: 's5',  matricula: 'E106', mc: 7.7, anoIngresso: 2022, cursoCodigo: 1, status: 'Ativo' },
    { cpf: '22222222207', nome: 'Charles Babbage',      dataNascimento: '1971-12-26', email: [],                                     telefone: [], login: 'charles', senha: 's6',  matricula: 'E107', mc: 5.5, anoIngresso: 2022, cursoCodigo: 1, status: 'Ativo' },
    { cpf: '22222222208', nome: 'Musa al-Khwarizmi',    dataNascimento: '1950-12-26', email: [],                                     telefone: [], login: 'musa',    senha: 's7',  matricula: 'E108', mc: 6.5, anoIngresso: 2023, cursoCodigo: 5, status: 'Ativo' },
    { cpf: '22222222209', nome: 'Cesar Lattes',         dataNascimento: '1924-06-11', email: ['cesar@cnpq.com', 'lattes@curriculo.com'], telefone: [], login: 'lattes', senha: 's8', matricula: 'E109', mc: 6.0, anoIngresso: 2023, cursoCodigo: 1, status: 'Ativo' },
    { cpf: '22222222210', nome: 'Donald Knuth',         dataNascimento: '1938-01-10', email: ['knuth@algorithms.com'],               telefone: [], login: 'knuth',   senha: 's9',  matricula: 'E110', mc: 2.1, anoIngresso: 2023, cursoCodigo: 5, status: 'Ativo' },
    { cpf: '22222222211', nome: 'Abraham Silberschatz', dataNascimento: '1956-01-10', email: ['silberchatz@sgbd.com'],               telefone: [], login: 'abraham', senha: 's10', matricula: 'E111', mc: 3.3, anoIngresso: 2023, cursoCodigo: 4, status: 'Ativo' },
    { cpf: '22222222212', nome: 'Elmasri Navathe',      dataNascimento: '1944-03-24', email: [],                                     telefone: [], login: 'elmasri', senha: 's11', matricula: 'E112', mc: 4.5, anoIngresso: 2024, cursoCodigo: 2, status: 'Ativo' },
    { cpf: '22222222213', nome: 'Ramakrishnam Raghu',   dataNascimento: '1965-08-22', email: [],                                     telefone: [], login: 'raghu',   senha: 's12', matricula: 'E113', mc: 8.1, anoIngresso: 2024, cursoCodigo: 2, status: 'Ativo' }
];

/**
 * Limpa as coleções do CRUD e reinsere os dados de exemplo.
 * Pode ser chamada diretamente por um scheduler para resetar o banco vitrine.
 */
async function resetarBancoMongo() {
    await Vinculo.deleteMany({});
    await Estudante.deleteMany({});
    await Curso.deleteMany({});
    await Usuario.deleteMany({});

    const mapaCursos = new Map();
    for (const c of SEED_CURSOS) {
        const doc = await Curso.create({
            nome: c.nome,
            grau: c.grau,
            turno: c.turno,
            campus: c.campus,
            nivel: c.nivel
        });
        mapaCursos.set(c.codigo, doc._id);
    }

    for (const item of SEED_ESTUDANTES) {
        const usuario = await Usuario.create({
            cpf: item.cpf,
            nome: item.nome,
            dataNascimento: new Date(item.dataNascimento),
            email: item.email,
            telefone: item.telefone,
            login: item.login,
            senha: item.senha
        });

        const estudante = await Estudante.create({
            matricula: item.matricula,
            usuario: usuario._id,
            mc: item.mc,
            anoIngresso: item.anoIngresso
        });

        await Vinculo.create({
            estudante: estudante._id,
            curso: mapaCursos.get(item.cursoCodigo),
            dataIngresso: null,
            status: item.status,
            dataSaida: null
        });
    }

    console.log('✓ Coleções MongoDB resetadas e populadas com sucesso.');
}

async function garantirSeedMongo() {
    const [totalUsuarios, totalCursos] = await Promise.all([
        Usuario.countDocuments(),
        Curso.countDocuments()
    ]);

    if (totalUsuarios === 0 && totalCursos === 0) {
        await resetarBancoMongo();
        return { inicializado: true };
    }
    return { inicializado: false };
}

module.exports = {
    resetarBancoMongo,
    garantirSeedMongo
};
