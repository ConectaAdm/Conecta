const SUPABASE_URL = 'https://ogpylujeroumxxhnpzwo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xN98jCv8nuTgBJoJN5wZXQ_3kb1F_MM';

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const form = document.getElementById('loginForm');

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const email = document.getElementById('email').value;
  const senha = document.getElementById('senha').value;
  const btnSubmit = form.querySelector('button[type="submit"]');

  btnSubmit.disabled = true;
  btnSubmit.innerText = 'Entrando...';

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email,
      password: senha,
    });

    if (error) throw error;

    window.location.href = '/pages/dashboard.html';

  } catch (error) {
    alert('Erro ao fazer login: ' + error.message);
    console.error(error);
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerText = 'Entrar';
  }
});

// Login com Google
const btnGoogleLogin = document.getElementById('btnGoogleLogin');

if (btnGoogleLogin) {
  btnGoogleLogin.addEventListener('click', async () => {
    const spanText = btnGoogleLogin.querySelector('span');
    const originalText = spanText ? spanText.textContent : 'Continuar com o Google';

    btnGoogleLogin.disabled = true;
    if (spanText) spanText.textContent = 'Redirecionando...';

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/pages/dashboard.html`
      }
    });

    if (error) {
      alert('Erro ao conectar com o Google: ' + error.message);
      console.error(error);
      btnGoogleLogin.disabled = false;
      if (spanText) spanText.textContent = originalText;
    }
  });
}

const { data, error } = await supabaseClient.auth.signInWithPassword({
  email,
  password,
});

if (error) {
  const msg = error.message.toLowerCase();

  if (msg.includes("invalid login credentials") || msg.includes("email not confirmed")) {
    mostrarErro("E-mail ou senha incorretos. Verifique seus dados ou cadastre-se.");
  } else {
    mostrarErro("Não foi possível entrar agora. Tente novamente em instantes.");
  }
  return;
}

window.location.href = "/pages/dashboard.html";
