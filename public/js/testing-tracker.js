
(() => {
    'use strict';

    const CHAVE_SESSAO = 'conecta_avaliacao';

    const paginasPermitidas = [
        '/dashboard',
        '/materiais',
        '/pomodoro',
        '/chat',
        '/perfil'
    ];

    const pagina = window.location.pathname
        .replace(/^\/pages\//, '/')
        .replace(/\.html$/, '');

    if (!paginasPermitidas.includes(pagina)) {
        return;
    }

    // ==========================================
    // CONTROLE DA SESSÃO
    // ==========================================

    function obterSessao() {
        try {
            const registro = sessionStorage.getItem(
                CHAVE_SESSAO
            );

            if (!registro) return null;

            const sessao = JSON.parse(registro);

            if (
                !sessao.id ||
                !sessao.participante ||
                sessao.consentimento !== true ||
                !['iniciado', 'interrupcao_pendente']
                    .includes(sessao.status)
            ) {
                return null;
            }

            return sessao;

        } catch {
            return null;
        }
    }

    function obterSessaoAtiva() {
        const sessao = obterSessao();

        if (!sessao || sessao.status !== 'iniciado') {
            return null;
        }

        return sessao;
    }

    const sessaoInicial = obterSessao();

    if (!sessaoInicial) return;

    let inicio =
        document.hidden ||
        sessaoInicial.status !== 'iniciado'
            ? null
            : performance.now();

    let tempoAcumulado = 0;
    let interrompendo = false;

    // ==========================================
    // REGISTRO DE LOGS
    // ==========================================

    async function registrarLog(
        tipo,
        duracao = null,
        acao = null
    ) {
        const sessao = obterSessaoAtiva();

        if (
            !sessao ||
            sessao.id !== sessaoInicial.id
        ) {
            return;
        }

        const dados = {
            session_id: sessao.id,
            participant_code: sessao.participante,
            event_type: tipo,
            page: pagina
        };

        if (tipo === 'feature_used') {
            dados.action = acao;
        } else {
            dados.duration_seconds = duracao;
        }

        try {
            const resposta = await fetch(
                '/api/testing/logs',
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    keepalive: true,

                    body: JSON.stringify(dados)
                }
            );

            if (!resposta.ok) {
                const detalhes = await resposta.text();

                console.warn(
                    '[Avaliação] Log não registrado:',
                    {
                        tipo,
                        pagina,
                        acao,
                        status: resposta.status,
                        erro: detalhes
                    }
                );

                return;
            }

            console.log(
                '[Avaliação]',
                tipo,
                pagina,
                acao || duracao
            );

        } catch {
            console.warn(
                '[Avaliação] Falha no monitoramento.'
            );
        }
    }

    // Registrar utilização das funcionalidades

    window.registrarAcaoAvaliacao = async function (acao) {
        return registrarLog(
            'feature_used',
            null,
            acao
        );
    };

    // ==========================================
    // CONTROLE DE TEMPO
    // ==========================================

    function pausarTempo() {
        if (inicio !== null) {
            tempoAcumulado += performance.now() - inicio;
            inicio = null;
        }
    }

    function registrarTempo() {
        pausarTempo();

        if (!obterSessaoAtiva()) {
            tempoAcumulado = 0;
            return Promise.resolve();
        }

        const segundos = Math.floor(
            tempoAcumulado / 1000
        );

        if (segundos > 0) {
            tempoAcumulado -= segundos * 1000;

            return registrarLog(
                'page_duration',
                segundos
            );
        }

        return Promise.resolve();
    }

    // ==========================================
    // INTERRUPÇÃO DA PARTICIPAÇÃO
    // ==========================================

    async function interromperParticipacao() {

        if (interrompendo) return;

        const sessao = obterSessao();

        if (
            !sessao ||
            sessao.id !== sessaoInicial.id
        ) {
            return;
        }

        if (sessao.status === 'iniciado') {

            const confirmou = window.confirm(
                'Deseja interromper sua participação?\n\n' +
                'A coleta de novos dados da avaliação ' +
                'será interrompida.\n\n' +
                'Os dados registrados anteriormente ' +
                'permanecerão armazenados.\n\n' +
                'Você poderá continuar utilizando o Conecta.'
            );

            if (!confirmou) return;

            // Pausar imediatamente a coleta local.

            sessao.status = 'interrupcao_pendente';

            sessionStorage.setItem(
                CHAVE_SESSAO,
                JSON.stringify(sessao)
            );
        }

        interrompendo = true;

        pausarTempo();
        tempoAcumulado = 0;

        atualizarPainel();

        const controlador = new AbortController();

        const limite = setTimeout(() => {
            controlador.abort();
        }, 10000);

        try {

            const resposta = await fetch(
                '/api/testing/interrupt',
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    signal: controlador.signal,

                    body: JSON.stringify({
                        session_id: sessao.id,
                        participant_code: sessao.participante
                    })
                }
            );

            const dados = await resposta.json();

            if (
                !resposta.ok ||
                dados.success !== true ||
                dados.result?.status !== 'interrompido'
            ) {
                throw new Error(
                    dados.error ||
                    'Interrupção não confirmada.'
                );
            }

            // Remover a sessão somente após
            // a confirmação do servidor.

            const sessaoAtual = obterSessao();

            if (sessaoAtual?.id === sessao.id) {
                sessionStorage.removeItem(
                    CHAVE_SESSAO
                );
            }

            document.getElementById(
                'conecta-avaliacao-painel'
            )?.remove();

            console.log(
                '[Avaliação] Participação interrompida.'
            );

            window.alert(
                'Sua participação foi interrompida.\n\n' +
                'Você pode continuar utilizando o Conecta ' +
                'sem o monitoramento da avaliação.'
            );

        } catch (erro) {

            console.warn(
                '[Avaliação] Interrupção não confirmada:',
                erro.message
            );

            window.alert(
                'A coleta local foi pausada, mas não foi ' +
                'possível confirmar a interrupção no servidor.\n\n' +
                'Tente novamente. Se o problema persistir, ' +
                'informe ao responsável pela avaliação.'
            );

        } finally {

            clearTimeout(limite);

            interrompendo = false;

            atualizarPainel();
        }
    }

    // ==========================================
    // ATUALIZAÇÃO DO PAINEL
    // ==========================================

    function atualizarPainel() {

        const painel = document.getElementById(
            'conecta-avaliacao-painel'
        );

        if (!painel) return;

        const sessao = obterSessao();

        if (
            !sessao ||
            sessao.id !== sessaoInicial.id
        ) {
            painel.remove();
            return;
        }

        const pendente =
            sessao.status === 'interrupcao_pendente';

        const status = document.getElementById(
            'conecta-avaliacao-status'
        );

        const descricao = document.getElementById(
            'conecta-avaliacao-descricao'
        );

        const finalizar = document.getElementById(
            'conecta-avaliacao-finalizar'
        );

        const interromper = document.getElementById(
            'conecta-avaliacao-interromper'
        );

        painel.classList.toggle(
            'avaliacao-pendente',
            pendente
        );

        status.textContent = pendente
            ? 'Coleta pausada'
            : 'Avaliação em andamento';

        descricao.textContent = pendente
            ? 'Aguardando confirmação da interrupção.'
            : 'Ao terminar o teste, envie seu feedback.';

        finalizar.disabled = pendente || interrompendo;

        finalizar.textContent = 'Finalizar avaliação';

        interromper.disabled = interrompendo;

        interromper.textContent = interrompendo
            ? 'Interrompendo...'
            : pendente
                ? 'Tentar novamente'
                : 'Interromper participação';
    }

    // ==========================================
    // CRIAR PAINEL FLUTUANTE
    // ==========================================

    function criarPainelAvaliacao() {

        const sessao = obterSessao();

        if (
            !sessao ||
            sessao.id !== sessaoInicial.id
        ) {
            return;
        }

        if (
            document.getElementById(
                'conecta-avaliacao-painel'
            )
        ) {
            atualizarPainel();
            return;
        }

        // Carregar CSS

        if (
            !document.getElementById(
                'conecta-avaliacao-estilos'
            )
        ) {

            const estilos = document.createElement('link');

            estilos.id = 'conecta-avaliacao-estilos';
            estilos.rel = 'stylesheet';
            estilos.href = '/css/testing-tracker.css';

            document.head.appendChild(estilos);
        }

        const painel = document.createElement('aside');

        painel.id = 'conecta-avaliacao-painel';

        painel.setAttribute(
            'aria-label',
            'Avaliação de usabilidade'
        );

        painel.innerHTML = `
            <div class="avaliacao-status">

                <span
                    class="avaliacao-indicador"
                    aria-hidden="true"
                ></span>

                <span
                    id="conecta-avaliacao-status"
                    aria-live="polite"
                >
                    Avaliação em andamento
                </span>

            </div>

            <p
                class="avaliacao-descricao"
                id="conecta-avaliacao-descricao"
            >
                Ao terminar o teste, envie seu feedback.
            </p>

            <button
                type="button"
                id="conecta-avaliacao-finalizar"
            >
                Finalizar avaliação
            </button>

            <button
                type="button"
                id="conecta-avaliacao-interromper"
            >
                Interromper participação
            </button>
        `;

        document.body.appendChild(painel);

        const finalizar = document.getElementById(
            'conecta-avaliacao-finalizar'
        );

        const interromper = document.getElementById(
            'conecta-avaliacao-interromper'
        );

        // Encaminhar para o formulário de feedback

        finalizar.addEventListener('click', async () => {

            const sessaoAtual = obterSessaoAtiva();

            if (
                !sessaoAtual ||
                sessaoAtual.id !== sessaoInicial.id
            ) {
                return;
            }

            finalizar.disabled = true;
            interromper.disabled = true;

            finalizar.textContent =
                'Carregando feedback...';

            await Promise.race([
                registrarTempo(),
                new Promise(resolve =>
                    setTimeout(resolve, 2000)
                )
            ]);

            window.location.href = '/feedback';
        });

        // Interromper participação

        interromper.addEventListener(
            'click',
            interromperParticipacao
        );

        atualizarPainel();
    }

    // ==========================================
    // INICIALIZAÇÃO
    // ==========================================

    if (document.readyState === 'loading') {

        document.addEventListener(
            'DOMContentLoaded',
            criarPainelAvaliacao,
            { once: true }
        );

    } else {

        criarPainelAvaliacao();
    }

    registrarLog('page_view');

    // Pausar a contagem quando a aba fica oculta

    document.addEventListener(
        'visibilitychange',
        () => {

            if (!obterSessaoAtiva()) {
                inicio = null;
                tempoAcumulado = 0;
                return;
            }

            if (document.hidden) {

                registrarTempo();

            } else if (inicio === null) {

                inicio = performance.now();
            }
        }
    );

    // Registrar tempo ao sair da página

    window.addEventListener(
        'pagehide',
        registrarTempo
    );

    // Restaurar estado ao voltar pelo histórico

    window.addEventListener(
        'pageshow',
        (evento) => {

            const sessao = obterSessao();

            const painel = document.getElementById(
                'conecta-avaliacao-painel'
            );

            if (
                !sessao ||
                sessao.id !== sessaoInicial.id
            ) {

                painel?.remove();

                inicio = null;
                tempoAcumulado = 0;

                return;
            }

            if (evento.persisted) {

                if (sessao.status === 'iniciado') {

                    registrarLog('page_view');

                    if (
                        !document.hidden &&
                        inicio === null
                    ) {
                        inicio = performance.now();
                    }

                } else {

                    inicio = null;
                    tempoAcumulado = 0;
                }

                criarPainelAvaliacao();
            }
        }
    );

})();