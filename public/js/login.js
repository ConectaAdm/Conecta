const SUPABASE_URL = 'https://ogpylujeroumxxhnpzwo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xN98jCv8nuTgBJoJN5wZXQ_3kb1F_MM';

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const form = document.getElementById('loginForm');
const loginErro = document.getElementById('loginErro');

function setErro(mensagem) {
  if (!loginErro) {
    if (mensagem) alert(mensagem);
    return;
  }
  loginErro.textContent = mensagem || '';
  loginErro.hidden = !mensagem;
}

if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setErro('');

    const email = document.getElementById('email').value.trim();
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
        if (msg.includes('invalid login credentials') || msg.includes('email not confirmed')) {
          setErro('E-mail ou senha incorretos. Verifique seus dados ou cadastre-se.');
        } else {
          setErro('Não foi possível entrar agora. Tente novamente em instantes.');
        }
        return;
      }

      window.location.href = '/pages/dashboard.html';
    } catch (error) {
      console.error(error);
      setErro('Não foi possível entrar agora. Tente novamente em instantes.');
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.innerText = 'Entrar';
    }
  });
}

// Login com Google
const btnGoogleLogin = document.getElementById('btnGoogleLogin');

if (btnGoogleLogin) {
  btnGoogleLogin.addEventListener('click', async () => {
    setErro('');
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
        setErro('Erro ao conectar com o Google: ' + error.message);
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
