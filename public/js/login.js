const SUPABASE_URL = 'https://ogpylujeroumxxhnpzwo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xN98jCv8nuTgBJoJN5wZXQ_3kb1F_MM';

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const form = document.getElementById('loginForm');
const loginErro = document.getElementById('loginErro');
const loginSucesso = document.getElementById('loginSucesso');

function setErro(mensagem) {
  if (!loginErro) return;
  loginErro.textContent = mensagem || '';
  loginErro.hidden = !mensagem;
  if (mensagem && loginSucesso) loginSucesso.hidden = true;
}

function setSucesso(mensagem) {
  if (!loginSucesso) return;
  loginSucesso.textContent = mensagem || '';
  loginSucesso.hidden = !mensagem;
  if (mensagem && loginErro) loginErro.hidden = true;
}

if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setErro('');
    setSucesso('');

    const email = document.getElementById('email').value.trim().toLowerCase();
    const password = document.getElementById('senha').value;
    const btnSubmit = form.querySelector('button[type="submit"]');

    btnSubmit.disabled = true;
    btnSubmit.innerText = 'Entrando...';

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        const msg = (error.message || '').toLowerCase();

        if (msg.includes('too many requests')) {
          setErro('Erro ao fazer login: muitas tentativas seguidas. Aguarde alguns minutos.');
        } else {
          setErro('Erro ao fazer login: usuário ou senha incorretos ou não encontrados');
        }
        return;
      }

      window.location.href = '/pages/dashboard.html';
    } catch (error) {
      console.error(error);
      setErro('Erro ao fazer login: usuário ou senha incorretos ou não encontrados');
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.innerText = 'Entrar';
    }
  });
}

// Esqueci minha senha
const btnEsqueciSenha = document.getElementById('btnEsqueciSenha');

if (btnEsqueciSenha) {
  btnEsqueciSenha.addEventListener('click', async (event) => {
    event.preventDefault();
    setErro('');
    setSucesso('');

    const emailInput = document.getElementById('email');
    const email = emailInput ? emailInput.value.trim().toLowerCase() : '';

    if (!email) {
      setErro('Digite seu e-mail universitário acima antes de clicar em "Esqueceu a senha?".');
      if (emailInput) emailInput.focus();
      return;
    }

    const textoOriginal = btnEsqueciSenha.textContent;
    btnEsqueciSenha.textContent = 'Enviando...';
    btnEsqueciSenha.style.pointerEvents = 'none';

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/pages/redefinir-senha.html`,
      });

      if (error) {
        console.error(error);
        const msg = (error.message || '').toLowerCase();
        if (msg.includes('rate limit') || msg.includes('too many requests')) {
          setErro('Muitas solicitações seguidas. Aguarde alguns minutos antes de tentar novamente.');
        } else {
          setErro('Não foi possível enviar o e-mail de recuperação. Verifique se o e-mail está correto.');
        }
        return;
      }

      setSucesso('Enviamos um link de recuperação para o seu e-mail! Verifique sua caixa de entrada e o spam.');
    } catch (error) {
      console.error(error);
      setErro('Erro de conexão ao tentar enviar o e-mail de recuperação.');
    } finally {
      btnEsqueciSenha.textContent = textoOriginal;
      btnEsqueciSenha.style.pointerEvents = 'auto';
    }
  });
}

// Login com Google
const btnGoogleLogin = document.getElementById('btnGoogleLogin');

if (btnGoogleLogin) {
  btnGoogleLogin.addEventListener('click', async () => {
    setErro('');
    setSucesso('');
    const spanText = btnGoogleLogin.querySelector('span');
    const originalText = spanText ? spanText.textContent : 'Continuar com o Google';

    btnGoogleLogin.disabled = true;
    if (spanText) spanText.textContent = 'Redirecionando...';

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/pages/dashboard.html`,
        },
      });

      if (error) {
        console.error(error);
        setErro('Erro ao fazer login com o Google.');
        btnGoogleLogin.disabled = false;
        if (spanText) spanText.textContent = originalText;
      }
    } catch (error) {
      console.error(error);
      setErro('Não foi possível conectar com o Google agora.');
      btnGoogleLogin.disabled = false;
      if (spanText) spanText.textContent = originalText;
    }
  });
}