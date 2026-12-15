const statusEl = document.getElementById('status-selecao');
const botoes = document.querySelectorAll('.db-option');

function mostrarStatus(mensagem, cor = '') {
    statusEl.textContent = mensagem;
    statusEl.style.color = cor;
    statusEl.style.display = 'block';
}

function setBotoesDesabilitados(desabilitado) {
    botoes.forEach(btn => {
        btn.disabled = desabilitado;
        btn.style.opacity = desabilitado ? '0.6' : '1';
        btn.style.cursor = desabilitado ? 'wait' : 'pointer';
    });
}

async function selecionarBanco(banco) {
    const rotulo = banco === 'postgres' ? 'PostgreSQL' : 'MongoDB';
    setBotoesDesabilitados(true);
    mostrarStatus(`Conectando ao ${rotulo}...`);

    try {
        const res = await fetch(`/api/${banco}/conectar`, { method: 'POST' });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            mostrarStatus(data.mensagem || `Falha ao conectar ao ${rotulo}.`, '#dc2626');
            setBotoesDesabilitados(false);
            return;
        }

        window.location.href = `dashboard.html?db=${encodeURIComponent(banco)}`;
    } catch (err) {
        mostrarStatus(`Erro ao comunicar com o servidor: ${err.message}`, '#dc2626');
        setBotoesDesabilitados(false);
    }
}

botoes.forEach(btn => {
    btn.addEventListener('click', () => {
        const banco = btn.dataset.banco;
        if (banco === 'postgres' || banco === 'mongo') {
            selecionarBanco(banco);
        }
    });
});
