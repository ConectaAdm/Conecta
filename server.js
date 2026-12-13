// Importa o framework Express para criação de rotas e gerenciamento do servidor
const express = require('express');

// Importa o módulo nativo 'path' do Node.js para manipular caminhos de arquivos e diretórios
const path = require('path');

// Inicializa a aplicação Express
const app = express();

// Porta do servidor: usa a variável de ambiente PORT (útil em hospedagem) ou 3000 por padrão
const port = process.env.PORT || 3000;

// Caminhos absolutos: funcionam independentemente de onde o comando "node" foi executado
const PUBLIC_DIR = path.join(__dirname, 'public');
const PAGES_DIR = path.join(PUBLIC_DIR, 'pages');

// Segurança: não expõe o header "X-Powered-By: Express"
app.disable('x-powered-by');
const testingRoutes = require('./src/testing/testing.routes');

app.use('/api/testing', testingRoutes);


// ---------------------------------------------------------------------------
// PWA
// (devem ficar ANTES do express.static para que estas regras tenham prioridade)
// ---------------------------------------------------------------------------

// O service worker (sw.js) nunca deve ficar preso no cache do navegador,
// senão os usuários demoram a receber as atualizações do app.
app.get('/sw.js', (req, res) => {
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.set('Service-Worker-Allowed', '/');
    res.sendFile(path.join(PUBLIC_DIR, 'sw.js'));
});

// Entrega o manifesto com o tipo de conteúdo correto
app.get('/manifest.json', (req, res) => {
    res.type('application/manifest+json');
    res.sendFile(path.join(PUBLIC_DIR, 'manifest.json'));
});


// ---------------------------------------------------------------------------
// Arquivos estáticos (CSS, imagens, JavaScript do cliente) da pasta 'public'
// ---------------------------------------------------------------------------
app.use(express.static(PUBLIC_DIR));


// ---------------------------------------------------------------------------
// Rotas de páginas
// ---------------------------------------------------------------------------

// Rota principal: página inicial (Home), localizada diretamente em 'public'
app.get('/', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Mapa "rota -> arquivo" das páginas localizadas em 'public/pages'.
// Para criar uma nova página, basta adicionar uma linha aqui.
const pages = {
    '/login': 'login.html',           // Login
    '/cadastro': 'cadastro.html', 
    '/redefinir-senha': 'redefinir-senha.html',    // Cadastro
    '/dashboard': 'dashboard.html',   // Painel de Controle (Dashboard)
    '/chat': 'chat.html',             // Chat de conversas
    '/materiais': 'materiais.html',   // Materiais de estudo ou conteúdo
    '/pomodoro': 'pomodoro.html',     // Ferramenta de produtividade Pomodoro
    '/perfil': 'perfil.html',
    '/avaliacao': 'avaliacao.html',
    '/feedback': 'feedback.html',         // Perfil do usuário
};

Object.entries(pages).forEach(([route, file]) => {
    app.get(route, (req, res) => {
        res.sendFile(path.join(PAGES_DIR, file));
    });
});


// ---------------------------------------------------------------------------
// Tratamento de erros
// ---------------------------------------------------------------------------

// 404: nenhuma rota ou arquivo estático correspondeu à requisição
app.use((req, res) => {
    res.status(404).send('Página não encontrada');
});

// Erros gerais (ex.: falha ao enviar um arquivo): registra no console e responde sem vazar detalhes
app.use((err, req, res, next) => {
    console.error(`Erro em ${req.method} ${req.originalUrl}:`, err.message);

    // Se a resposta já começou a ser enviada, delega ao tratador padrão do Express
    if (res.headersSent) return next(err);

    res.status(err.status || 500).send('Erro interno do servidor');
});


// ---------------------------------------------------------------------------
// Inicialização
// ---------------------------------------------------------------------------

// Inicia o servidor e faz com que ele escute as requisições na porta definida
const server = app.listen(port, () => {
    console.log(`Servidor ativo em http://localhost:${port}`);
});

// Encerramento limpo: finaliza as conexões em andamento ao receber Ctrl+C ou sinal de parada
function shutdown(signal) {
    console.log(`\n${signal} recebido. Encerrando o servidor...`);
    server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
