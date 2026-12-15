const db = require('./database');

let timerAtual = null;

function calcularProximoHorario(hora = 0, minuto = 5) {
    const agora = new Date();
    const proximo = new Date(agora);
    proximo.setHours(hora, minuto, 0, 0);

    if (proximo <= agora) {
        proximo.setDate(proximo.getDate() + 1);
    }
    return proximo;
}

async function executarResetDiario() {
    const inicio = new Date().toISOString();
    console.log(`[scheduler] Iniciando reset diário dos bancos (${inicio})...`);

    try {
        await db.resetarPostgres();
    } catch (err) {
        console.error('[scheduler] Erro ao resetar PostgreSQL:', err.message);
    }

    try {
        await db.resetarMongo();
    } catch (err) {
        console.error('[scheduler] Erro ao resetar MongoDB:', err.message);
    }

    console.log('[scheduler] Ciclo de reset diário finalizado.');
}

function agendarProximoReset(hora = 0, minuto = 5) {
    const proximo = calcularProximoHorario(hora, minuto);
    const delayMs = proximo.getTime() - Date.now();

    console.log(`[scheduler] Próximo reset agendado para ${proximo.toLocaleString('pt-BR')} (00:05).`);

    timerAtual = setTimeout(async () => {
        await executarResetDiario();
        agendarProximoReset(hora, minuto);
    }, delayMs);

    if (typeof timerAtual.unref === 'function') {
        timerAtual.unref();
    }
}

function iniciarSchedulerReset() {
    if (process.env.ENABLE_RESET_SCHEDULER === 'false') {
        console.log('[scheduler] Desabilitado via ENABLE_RESET_SCHEDULER=false.');
        return;
    }

    pararSchedulerReset();
    agendarProximoReset(0, 5);
}

function pararSchedulerReset() {
    if (timerAtual) {
        clearTimeout(timerAtual);
        timerAtual = null;
    }
}

module.exports = {
    iniciarSchedulerReset,
    pararSchedulerReset,
    executarResetDiario,
    calcularProximoHorario
};
