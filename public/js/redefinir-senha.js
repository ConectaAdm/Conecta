const SUPABASE_URL = 'https://ogpylujeroumxxhnpzwo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xN98jCv8nuTgBJoJN5wZXQ_3kb1F_MM';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const form = document.getElementById('redefinirForm');
const erroEl = document.getElementById('redefinirErro');
const sucessoEl = document.getElementById('redefinirSucesso');

function setErro(msg) {
  if (!erroEl) return;
  erroEl.textContent = msg || '';
  erroEl.hidden = !msg;
  if (msg && sucessoEl) sucessoEl.hidden = true;
}

function setSucesso(msg) {
  if (!sucessoEl) return;
  sucessoEl.textContent = msg || '';
  sucessoEl.hidden = !msg;
  if (msg && erroEl) erroEl.hidden = true;
}

supabaseClient.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') {
    setErro('');
  }
});

if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setErro('');
    setSucesso('');

    const novaSenhaInput = document.getElementById('novaSenha');
    const confirmarSenhaInput = document.getElementById('confirmarSenha');
    const btnSubmit = form.querySelector('button[type="submit"]');

    const novaSenha = novaSenhaInput ? novaSenhaInput.value : '';
    const confirmarSenha = confirmarSenhaInput ? confirmarSenhaInput.value : '';

    if (novaSenha.length < 6) {
      setErro('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (novaSenha !== confirmarSenha) {
      setErro('As senhas não coincidem. Digite novamente.');
      return;
    }

    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.innerText = 'Salvando...';
    }

    try {
      const { data: sessionData } = await supabaseClient.auth.getSession();
      const hasRecoveryHash = window.location.hash.includes('access_token=') || window.location.search.includes('code=');

      if (!sessionData?.session && !hasRecoveryHash) {
        setErro('Sessão de recuperação não encontrada. Abra o link enviado para o seu e-mail.');
        return;
      }

      const { error } = await supabaseClient.auth.updateUser({
        password: novaSenha,
      });

      if (error) {
        console.error(error);
        setErro('Link expirado ou inválido. Solicite a recuperação de senha novamente.');
        return;
      }

      setSucesso('Senha alterada com sucesso! Redirecionando para o login...');
      await supabaseClient.auth.signOut();
      setTimeout(() => {
        window.location.href = '/pages/login.html';
      }, 2000);
    } catch (error) {
      console.error(error);
      setErro('Não foi possível atualizar a senha agora.');
    } finally {
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.innerText = 'Salvar nova senha';
      }
    }
  });
}