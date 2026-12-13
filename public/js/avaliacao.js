
const nome = document.getElementById('participantName');
const consentimento = document.getElementById('consentimento');
const iniciarTeste = document.getElementById('iniciarTeste');
const mensagem = document.getElementById('mensagem');

let enviando = false;
let sessaoIniciada = false;

// Verifica se o participante pode iniciar
function atualizarBotao() {
    iniciarTeste.disabled =
        enviando ||
        sessaoIniciada ||
        nome.value.trim().length < 2 ||
        nome.value.trim().length > 150 ||
        !consentimento.checked;
}

nome.addEventListener('input', atualizarBotao);
consentimento.addEventListener('change', atualizarBotao);

atualizarBotao();

// Envia a sessão ao backend
iniciarTeste.addEventListener('click', async () => {

    if (iniciarTeste.disabled) {
        return;
    }

    enviando = true;
    atualizarBotao();

    iniciarTeste.textContent = 'Iniciando avaliação...';
    mensagem.textContent = '';
    mensagem.className = '';

    try {

        const resposta = await fetch('/api/testing/sessions', {
            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                participant_name: nome.value.trim(),
                consent: consentimento.checked
            })
        });

        const resultado = await resposta.json();

        if (!resposta.ok || !resultado.success) {
            throw new Error(
                resultado.error ||
                'Não foi possível iniciar a avaliação.'
            );
        }

        const sessao = {
            id: resultado.session.id,
            participante: resultado.session.participant_code,
            inicio: resultado.session.started_at,
            consentimento: true,
            status: 'iniciado'
        };

        sessaoIniciada = true;

        sessionStorage.setItem(
            'conecta_avaliacao',
            JSON.stringify(sessao)
        );

        mensagem.className = 'sucesso';

        mensagem.textContent =
            'Avaliação iniciada com sucesso! Código: ' +
            sessao.participante;

        nome.disabled = true;
        consentimento.disabled = true;

        iniciarTeste.textContent = 'Avaliação iniciada';
        // Redireciona para o login do Conecta
        window.location.href = '/login';

    } catch (erro) {

        mensagem.className = 'erro';
        mensagem.textContent = sessaoIniciada
            ? 'Sessão registrada, mas não foi possível salvar a sessão no navegador.'
            : erro.message;

        iniciarTeste.textContent = sessaoIniciada
            ? 'Avaliação iniciada'
            : 'Iniciar avaliação';

    } finally {
        enviando = false;
        atualizarBotao();
    }
});
