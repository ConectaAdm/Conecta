const SUPABASE_URL = 'https://ogpylujeroumxxhnpzwo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xN98jCv8nuTgBJoJN5wZXQ_3kb1F_MM';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const form = document.getElementById('loginForm');
const loginErro = document.getElementById('loginErro');
const loginSucesso = document.getElementById('loginSucesso');

const PROD_URL = 'https://conecta-phi-five.vercel.app';

function getRedirectBaseUrl() {
  const { origin, hostname } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return origin;
  }
  return PROD_URL;
}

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

// "Lembrar de mim": guarda só o e-mail neste aparelho (nunca a senha)
const CHAVE_EMAIL_LEMBRADO = 'conecta_email_lembrado';
const campoEmail = document.getElementById('email');
const campoLembrar = document.getElementById('lembrar');
try {
  const emailSalvo = localStorage.getItem(CHAVE_EMAIL_LEMBRADO);
  if (emailSalvo && campoEmail && campoLembrar) {
    campoEmail.value = emailSalvo;
    campoLembrar.checked = true;
  }
} catch { /* navegador sem localStorage: segue sem lembrar */ }

if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setErro('');
    setSucesso('');

    const emailInput = document.getElementById('email');
    const senhaInput = document.getElementById('senha');
    const btnSubmit = form.querySelector('button[type="submit"]');

    const email = emailInput ? emailInput.value.trim().toLowerCase() : '';
    const password = senhaInput ? senhaInput.value : '';

    if (!email || !password) {
      setErro('Erro ao fazer login: usuário ou senha incorretos ou não encontrados');
      return;
    }

    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.innerText = 'Entrando...';
    }

    try {
      const { error } = await supabaseClient.auth.signInWithPassword({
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

      try {
        if (campoLembrar?.checked) localStorage.setItem(CHAVE_EMAIL_LEMBRADO, email);
        else localStorage.removeItem(CHAVE_EMAIL_LEMBRADO);
      } catch { /* sem localStorage */ }

      window.location.href = `${getRedirectBaseUrl()}/pages/dashboard.html`;
    } catch (error) {
      console.error(error);
      setErro('Erro ao fazer login: usuário ou senha incorretos ou não encontrados');
    } finally {
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.innerText = 'Entrar';
      }
    }
  });
}

// Esqueci minha senha
const btnEsqueciSenha = document.getElementById('btnEsqueciSenha');

if (btnEsqueciSenha) {
  btnEsqueciSenha.addEventListener('click', async () => {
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
    btnEsqueciSenha.disabled = true;

    try {
      const redirectTo = `${getRedirectBaseUrl()}/pages/redefinir-senha.html`;
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo,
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
      btnEsqueciSenha.disabled = false;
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
      const { error } = await supabaseClient.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${getRedirectBaseUrl()}/pages/dashboard.html`,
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