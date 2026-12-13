document.addEventListener('DOMContentLoaded', () => {

    const CHAVE_SESSAO = 'conecta_avaliacao';

    const formulario = document.getElementById('feedbackForm');
    const perguntas = document.getElementById('perguntas');
    const botao = document.getElementById('enviarFeedback');
    const mensagem = document.getElementById('mensagem');

    const sessaoInvalida = document.getElementById('sessaoInvalida');

    const feedbackConcluido = document.getElementById(
        'feedbackConcluido'
    );

    let sessao = null;
    let enviando = false;
    const interromper = document.getElementById('interromperFeedback');
    const feedbackInterrompido = document.getElementById('feedbackInterrompido');

    // Recuperar a sessão de avaliação

    try {
        const registro = sessionStorage.getItem(CHAVE_SESSAO);

        if (registro) {
            sessao = JSON.parse(registro);
        }

    } catch (erro) {
        sessao = null;
    }

    // Verificar se existe uma sessão ativa

    if (
        !sessao ||
        !sessao.id ||
        !sessao.participante ||
        sessao.consentimento !== true ||
        !['iniciado', 'interrupcao_pendente'].includes(sessao.status)
    ) {
        sessaoInvalida.hidden = false;
        return;
    }

    formulario.hidden = false;

    // Critérios de avaliação

    const criterios = [
        {
            nome: 'ease_of_use',
            titulo: 'Facilidade de uso'
        },
        {
            nome: 'satisfaction',
            titulo: 'Satisfação geral'
        },
        {
            nome: 'interface_quality',
            titulo: 'Qualidade da interface'
        },
        {
            nome: 'navigation_ease',
            titulo: 'Facilidade de navegação'
        },
        {
            nome: 'feature_usefulness',
            titulo: 'Utilidade das funcionalidades'
        }
    ];

    // Criar as perguntas e opções de resposta

    criterios.forEach((criterio, indice) => {

        const campo = document.createElement('fieldset');
        campo.className = 'pergunta';

        const legenda = document.createElement('legend');

        legenda.textContent =
            `${indice + 1}. ${criterio.titulo}`;

        campo.appendChild(legenda);

        const escala = document.createElement('div');
        escala.className = 'escala-notas';

        for (let nota = 1; nota <= 5; nota++) {

            const opcao = document.createElement('label');
            opcao.className = 'opcao-nota';

            const input = document.createElement('input');

            input.type = 'radio';
            input.name = criterio.nome;
            input.value = String(nota);
            input.required = true;

            const texto = document.createElement('span');
            texto.textContent = String(nota);

            opcao.appendChild(input);
            opcao.appendChild(texto);

            escala.appendChild(opcao);
        }

        campo.appendChild(escala);
        perguntas.appendChild(campo);
    });

    // Exibir mensagens

    function mostrarMensagem(texto, tipo) {

        mensagem.textContent = texto;
        mensagem.className = tipo;
    }

    // Interrupção voluntária, sem validar ou enviar as notas.
    function atualizarInterrupcao() {
        const pendente = sessao.status === 'interrupcao_pendente';
        botao.disabled = enviando || pendente;
        interromper.disabled = enviando;
        interromper.textContent = pendente ? 'Tentar novamente' : 'Interromper participação';
        formulario.querySelectorAll('input, textarea').forEach(campo => {
            campo.disabled = pendente || enviando;
        });
    }

    interromper.addEventListener('click', async () => {
        if (enviando) return;
        if (sessao.status === 'iniciado') {
            if (!window.confirm('Deseja interromper sua participação?\n\nOs dados anteriores permanecerão armazenados. As respostas deste formulário não serão enviadas.')) return;
            sessao.status = 'interrupcao_pendente';
            sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao));
        }
        enviando = true;
        atualizarInterrupcao();
        interromper.textContent = 'Interrompendo...';
        mostrarMensagem('Confirmando interrupção...', '');
        const controlador = new AbortController();
        const limite = setTimeout(() => controlador.abort(), 10000);
        try {
            const resposta = await fetch('/api/testing/interrupt', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                signal: controlador.signal,
                body: JSON.stringify({session_id: sessao.id, participant_code: sessao.participante})
            });
            const resultado = await resposta.json();
            if (!resposta.ok || resultado.success !== true || resultado.result?.status !== 'interrompido') {
                throw new Error(resultado.error || 'Interrupção não confirmada.');
            }
            sessionStorage.removeItem(CHAVE_SESSAO);
            formulario.reset();
            formulario.hidden = true;
            feedbackInterrompido.hidden = false;
        } catch (erro) {
            mostrarMensagem('Coleta local pausada. Não foi possível confirmar a interrupção no servidor. Tente novamente ou procure o responsável pela avaliação.', 'erro');
        } finally {
            clearTimeout(limite);
            enviando = false;
            atualizarInterrupcao();
        }
    });

    atualizarInterrupcao();
    if (sessao.status === 'interrupcao_pendente') {
        mostrarMensagem('Coleta pausada. Confirme a interrupção tentando novamente.', 'erro');
    }

    // Enviar feedback

    formulario.addEventListener('submit', async (evento) => {

        evento.preventDefault();

        if (enviando || sessao.status !== 'iniciado') {
            return;
        }

        const dadosFormulario = new FormData(formulario);

        const feedback = {
            session_id: sessao.id,
            participant_code: sessao.participante,

            difficulties: document
                .getElementById('difficulties')
                .value.trim(),

            suggestions: document
                .getElementById('suggestions')
                .value.trim()
        };

        // Validar todas as notas

        for (const criterio of criterios) {

            const nota = Number(
                dadosFormulario.get(criterio.nome)
            );

            if (
                !Number.isInteger(nota) ||
                nota < 1 ||
                nota > 5
            ) {
                mostrarMensagem(
                    'Responda todas as perguntas.',
                    'erro'
                );

                return;
            }

            feedback[criterio.nome] = nota;
        }

        // Impedir envios simultâneos

        enviando = true;
        botao.disabled = true;
        interromper.disabled = true;
        botao.textContent = 'Enviando feedback...';

        mostrarMensagem('', '');

        let concluido = false;

        try {

            const resposta = await fetch('/api/testing/feedback', {

                method: 'POST',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify(feedback)
            });

            const resultado = await resposta.json();

            if (
                !resposta.ok ||
                resultado.success !== true
            ) {
                throw new Error(
                    resultado.error ||
                    'Não foi possível enviar o feedback.'
                );
            }

            concluido = true;

            // Remover a sessão ativa do navegador

            sessionStorage.removeItem(CHAVE_SESSAO);

            // Exibir confirmação

            formulario.hidden = true;
            feedbackConcluido.hidden = false;

        } catch (erro) {

            mostrarMensagem(
                erro.message ||
                'Erro de comunicação com o servidor.',
                'erro'
            );

        } finally {

            enviando = false;

            if (!concluido) {
                botao.disabled = false;
                interromper.disabled = false;
                botao.textContent = 'Finalizar avaliação';
            }
        }
    });
});
