if (typeof window.supabaseClient === 'undefined') {
  const SUPABASE_URL = 'https://ogpylujeroumxxhnpzwo.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_xN98jCv8nuTgBJoJN5wZXQ_3kb1F_MM';
  window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}

const sb = window.supabaseClient;
let usuarioAtual = null;

window.toggleProfileMenu = function() {
  const profileMenu = document.getElementById('profileMenu');

  if (profileMenu) {
    profileMenu.classList.toggle('show');

    if (profileMenu.classList.contains('show')) {
      window.registrarAcaoAvaliacao?.('profile_menu_opened');
    }
  }
};

window.fazerLogout = async function() {
  await sb.auth.signOut();
  window.location.href = '/login';
};

window.openProfileModal = function() {
  const modal = document.getElementById('profileModal');
  const menu = document.getElementById('profileMenu');
  if (menu) menu.classList.remove('show');
  if (modal) modal.style.display = 'flex';

  const nameElement = document.getElementById('headerUserName');
  const courseElement = document.getElementById('headerUserCourse');

  const inputName = document.getElementById('inputName');
  const inputCourse = document.getElementById('inputCourse');

  if (inputName && nameElement) inputName.value = nameElement.innerText;
  if (inputCourse) inputCourse.value = usuarioAtual?.user_metadata?.course || '';
};

window.closeProfileModal = function() {
  const modal = document.getElementById('profileModal');
  if (modal) modal.style.display = 'none';
};

window.saveProfile = async function() {
  const novoNome = document.getElementById('inputName')?.value.trim();
  const novoCurso = document.getElementById('inputCourse')?.value.trim();

  if (!novoNome) {
    mostrarAviso('O nome não pode ficar vazio.', 'erro');
    return;
  }

  try {
    // 1. Atualiza no Supabase Auth (metadados)
    const { data, error: authError } = await sb.auth.updateUser({
      data: { nome: novoNome, course: novoCurso, full_name: novoNome }
    });

    if (authError) throw authError;

    // 2. Atualiza na tabela 'alunos' para manter sincronizado
    if (usuarioAtual) {
      await sb
        .from('alunos')
        .update({ nome: novoNome })
        .eq('id', usuarioAtual.id);
    }

    mostrarAviso('Perfil atualizado com sucesso!');
    window.closeProfileModal();
    await carregarDadosUsuario(); // Recarrega os dados imediatamente na tela

  } catch (err) {
    mostrarAviso(`Não foi possível salvar o perfil. ${traduzirErro(err.message)}`, 'erro');
    console.error(err);
  }
};

window.switchTab = function(tabId) {
  const tabContents = document.querySelectorAll('.tab-content');
  tabContents.forEach(content => content.classList.remove('active'));

  const tabButtons = document.querySelectorAll('.tab-btn');
  tabButtons.forEach(btn => btn.classList.remove('active'));

  const activeTab = document.getElementById(tabId);
  if (activeTab) activeTab.classList.add('active');

  const activeButton = Array.from(tabButtons).find(btn =>
    btn.getAttribute('onclick')?.includes(`'${tabId}'`)
  );
  if (activeButton) activeButton.classList.add('active');
};

document.addEventListener('DOMContentLoaded', async () => {
  await carregarDadosUsuario();

  sb.auth.onAuthStateChange(async (event, session) => {
    if (event === 'SIGNED_IN' && session?.user) {
      await carregarDadosUsuario();
    } else if (event === 'SIGNED_OUT') {
      window.location.href = '/login';
    }
  });

  window.addEventListener('click', (event) => {
    const profileContainer = document.querySelector('.user-profile-container');
    const profileMenu = document.getElementById('profileMenu');

    if (profileMenu && profileContainer && !profileContainer.contains(event.target)) {
      profileMenu.classList.remove('show');
    }
  });
});

async function carregarDadosUsuario() {
  try {
    const { data: { user }, error: authError } = await sb.auth.getUser();

    if (authError || !user) {
      window.location.href = '/login';
      return;
    }

    usuarioAtual = user;

    // Tenta buscar da tabela alunos
    let { data: aluno } = await sb
      .from('alunos')
      .select('nome, instituicao')
      .eq('id', user.id)
      .maybeSingle();

    const nomeGoogle = user.user_metadata?.nome || user.user_metadata?.full_name || user.user_metadata?.name || user.email.split('@')[0];
    const instituicaoInicial = user.user_metadata?.instituicao || 'Estudante';

    // Se entrou via Google (ou outro provedor) e ainda não existe na tabela 'alunos', cria o registro
    if (!aluno) {
      const { error: insertError } = await sb
        .from('alunos')
        .insert([
          {
            id: user.id,
            email: user.email,
            nome: nomeGoogle,
            instituicao: instituicaoInicial
          }
        ]);

      if (!insertError) {
        aluno = { nome: nomeGoogle, instituicao: instituicaoInicial };
      } else {
        console.error('Erro ao criar registro inicial na tabela alunos:', insertError);
      }
    }

    // ORDEM DE PRIORIDADE CORRIGIDA:
    // 1º user_metadata (o que foi alterado recentemente por último)
    // 2º tabela alunos
    // 3º email
    const nomeCompleto = user.user_metadata?.nome || user.user_metadata?.full_name || user.user_metadata?.name || aluno?.nome || user.email.split('@')[0];
    const instituicao = user.user_metadata?.course || user.user_metadata?.instituicao || aluno?.instituicao || 'Estudante';

    const nameElement = document.getElementById('headerUserName');
    const courseElement = document.getElementById('headerUserCourse');
    const avatarElement = document.getElementById('userAvatarInitials');

    if (nameElement) nameElement.innerText = nomeCompleto;
    if (courseElement) courseElement.innerText = instituicao;

    if (avatarElement) {
      const partesNome = nomeCompleto.trim().split(' ');
      let iniciais = partesNome[0].charAt(0).toUpperCase();
      if (partesNome.length > 1) {
        iniciais += partesNome[partesNome.length - 1].charAt(0).toUpperCase();
      }
      avatarElement.innerText = iniciais;
    }

  } catch (err) {
    console.error('Erro ao carregar os dados do perfil:', err);
  }
}

// ==========================================
// LOGS DE AVALIAÇÃO DE USABILIDADE
// ==========================================

document.addEventListener('click', (event) => {
  const elemento = event.target.closest(
    '[data-testing-action]'
  );

  if (!elemento) return;

  const acao = elemento.dataset.testingAction;

  if (acao) {
    window.registrarAcaoAvaliacao?.(acao);
  }
}, true);

window.abrirTodosMateriais = async function () {
    await window.registrarAcaoAvaliacao?.(
        'dashboard_all_materials_clicked'
    );

    window.location.href = '/materiais';
};