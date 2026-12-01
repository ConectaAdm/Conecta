const SUPABASE_URL = 'https://ogpylujeroumxxhnpzwo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xN98jCv8nuTgBJoJN5wZXQ_3kb1F_MM';

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const form = document.getElementById('redefinirForm');
const erroEl = document.getElementById('redefinirErro');
const sucessoEl = document.getElementById('redefinirSucesso');

function setErro(msg) {
  erroEl.textContent = msg || '';
  erroEl.hidden = !msg;
  if (msg) sucessoEl.hidden = true;
}

function setSucesso(msg) {
  sucessoEl.textContent = msg || '';
  sucessoEl.hidden = !msg;
  if (msg) erroEl.hidden = true;
}

// Garante que o token de recuperação da URL seja processado pelo Supabase
supabase.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') {
    setErro('');
  }
});

if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setErro('');
    setSucesso('');

    const novaSenha = document.getElementById('novaSenha').value;
    const confirmarSenha = document.getElementById('confirmarSenha').value;
    const btnSubmit = form.querySelector('button[type="submit"]');

    if (novaSenha.length < 6) {
      setErro('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (novaSenha !== confirmarSenha) {
      setErro('As senhas não coincidem. Digite novamente.');
      return;
    }

    btnSubmit.disabled = true;
    btnSubmit.innerText = 'Salvando...';

    try {
      const { error } = await supabase.auth.updateUser({
        password: novaSenha,
      });

      if (error) {
        console.error(error);
        setErro('Link expirado ou inválido. Solicite a recuperação de senha novamente.');
        return;
      }

      setSucesso('Senha alterada com sucesso! Redirecionando para o login...');
      await supabase.auth.signOut();
      setTimeout(() => {
        window.location.href = '/pages/login.html';
      }, 2000);
    } catch (error) {
      console.error(error);
      setErro('Não foi possível atualizar a senha agora.');
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.innerText = 'Salvar nova senha';
    }
  });
}