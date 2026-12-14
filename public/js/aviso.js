// Aviso na própria página (substitui o alert() nativo do navegador).
// Uso: mostrarAviso('Perfil salvo!')  ou  mostrarAviso('Algo deu errado.', 'erro')
(() => {
  'use strict';

  // Mensagens do Supabase vêm em inglês; traduz as mais comuns para o usuário.
  const TRADUCOES = [
    [/password should be at least (\d+)/i, (m) => `A senha precisa ter pelo menos ${m[1]} caracteres.`],
    [/user already registered/i, () => 'Este e-mail já está cadastrado. Tente entrar ou recuperar a senha.'],
    [/invalid login credentials/i, () => 'E-mail ou senha incorretos.'],
    [/email.*invalid|invalid.*email|unable to validate email/i, () => 'O e-mail informado não é válido.'],
    [/email not confirmed/i, () => 'Confirme seu e-mail pelo link que enviamos antes de entrar.'],
    [/rate limit|too many requests/i, () => 'Muitas tentativas seguidas. Aguarde alguns minutos.'],
    [/failed to fetch|network/i, () => 'Sem conexão com o servidor. Verifique sua internet.'],
  ];

  function traduzirErro(mensagem) {
    const texto = String(mensagem || '');
    for (const [regex, traduzir] of TRADUCOES) {
      const m = texto.match(regex);
      if (m) return traduzir(m);
    }
    return texto || 'Ocorreu um erro inesperado. Tente novamente.';
  }

  let area = null;

  function mostrarAviso(mensagem, tipo = 'sucesso', duracaoMs = 4500) {
    if (!area) {
      area = document.createElement('div');
      area.className = 'aviso-area';
      area.setAttribute('aria-live', 'polite');
      document.body.appendChild(area);
    }

    const aviso = document.createElement('div');
    aviso.className = `aviso aviso-${tipo}`;
    aviso.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');
    aviso.textContent = mensagem;

    const fechar = document.createElement('button');
    fechar.type = 'button';
    fechar.className = 'aviso-fechar';
    fechar.setAttribute('aria-label', 'Fechar aviso');
    fechar.textContent = '×';
    fechar.addEventListener('click', () => aviso.remove());
    aviso.appendChild(fechar);

    area.appendChild(aviso);
    setTimeout(() => aviso.remove(), duracaoMs);
  }

  window.mostrarAviso = mostrarAviso;
  window.traduzirErro = traduzirErro;
})();
