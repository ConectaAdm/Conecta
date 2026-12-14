// ---------------------------------------------------------------------------
// Configuração do Supabase
// ---------------------------------------------------------------------------
const perfilSupabase =
  window.CONECTA_AUTH?.supabase ||
  window.supabase.createClient(
    'https://ogpylujeroumxxhnpzwo.supabase.co',
    'sb_publishable_xN98jCv8nuTgBJoJN5wZXQ_3kb1F_MM'
  );

// Valores padrão exibidos quando o usuário ainda não preencheu o perfil

// Estado da página
let usuarioAtual = null;
let tagsUsuario = [];

// Atalho para document.getElementById
const byId = (id) => document.getElementById(id);


// ---------------------------------------------------------------------------
// Inicialização e eventos do DOM
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  const { data: { session }, error } = await perfilSupabase.auth.getSession();

  if (error || !session) {
    window.location.href = '/pages/login.html';
    return;
  }
  usuarioAtual = session.user;

  ligarEventosInterface();
  await carregarPerfilBanco();
  atualizarDadosNaTela();
  carregarTagsSalvas();
  carregarPreferenciasEPrivacidade();
});

function ligarEventosInterface() {
  // Menu do perfil no header
  const trigger = byId('profileMenuTrigger');
  const menu = byId('profileMenu');
  if (trigger && menu) {
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const vaiAbrir = menu.hidden;
      menu.hidden = !vaiAbrir;
      trigger.setAttribute('aria-expanded', String(vaiAbrir));
      if (vaiAbrir) {
          window.registrarAcaoAvaliacao?.('profile_menu_opened');
      }
    });

    document.addEventListener('click', (e) => {
      if (!menu.hidden && !menu.contains(e.target) && !trigger.contains(e.target)) {
        menu.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Botões de abrir e fechar modal de editar perfil
  byId('openProfileModalBtn')?.addEventListener('click', openProfileModal);
  byId('openProfileModalMenuBtn')?.addEventListener('click', openProfileModal);
  byId('closeProfileModalIconBtn')?.addEventListener('click', closeProfileModal);
  byId('cancelProfileModalBtn')?.addEventListener('click', closeProfileModal);

  // Fechar modal ao clicar fora do card
  const modal = byId('profileModal');
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeProfileModal();
  });

  // Envio do formulário de editar perfil
  byId('editProfileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    await saveProfile();
  });

  // Tags
  byId('addTagBtn')?.addEventListener('click', adicionarTagAoBanco);
  byId('tagInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      adicionarTagAoBanco();
    }
  });

  // Preferências
  byId('preferencesForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const studyGoal = byId('studyGoalSelect')?.value || 'provas';
    const groupFormat = byId('groupFormatSelect')?.value || 'online';

    const { error } = await atualizarMetadados({
      study_goal: studyGoal,
      group_format: groupFormat
    });

    if (error) {
      mostrarFeedback(`Erro ao salvar preferências: ${error.message}`, true);
      return;
    }
    mostrarFeedback('Preferências de estudo salvas!');
    window.registrarAcaoAvaliacao?.('profile_preferences_saved')
  });

  // Privacidade
  byId('privacyForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const privacy = {
      show_in_syllabus_matches: Boolean(byId('privacyMatchSyllabus')?.checked),
      allow_study_invites: Boolean(byId('privacyStudyInvites')?.checked),
      hide_public_ratings: Boolean(byId('privacyHideRatings')?.checked)
    };

    const { error } = await atualizarMetadados({ privacy });

    if (error) {
      mostrarFeedback(`Erro ao salvar privacidade: ${error.message}`, true);
      return;
    }
    mostrarFeedback('Configurações de privacidade salvas!');
    window.registrarAcaoAvaliacao?.('profile_privacy_saved');
  });

  // Logout
  byId('logoutBtn')?.addEventListener('click', () => window.fazerLogout());
}

function mostrarFeedback(mensagem, isErro = false) {
  const banner = byId('feedbackBanner');
  if (!banner) {
    mostrarAviso(mensagem, isErro ? 'erro' : 'sucesso');
    return;
  }
  banner.textContent = mensagem;
  banner.hidden = false;
  banner.style.color = isErro ? '#b91c1c' : '#15803d';
}


// ---------------------------------------------------------------------------
// Persistência (Supabase Auth + tabela alunos)
// ---------------------------------------------------------------------------
async function carregarPerfilBanco() {
  const { data: porId } = await perfilSupabase
    .from('alunos')
    .select('nome, instituicao')
    .eq('id', usuarioAtual.id)
    .maybeSingle();

  let aluno = porId;
  if (!aluno) {
    const { data: porUserId } = await perfilSupabase
      .from('alunos')
      .select('nome, instituicao')
      .eq('user_id', usuarioAtual.id)
      .maybeSingle();
    aluno = porUserId;
  }

  if (aluno) {
    usuarioAtual = {
      ...usuarioAtual,
      user_metadata: {
        ...usuarioAtual.user_metadata,
        full_name: usuarioAtual.user_metadata?.full_name || aluno.nome,
        course: usuarioAtual.user_metadata?.course || aluno.instituicao
      }
    };
  }
}

async function atualizarMetadados(novosDados) {
  const { data, error } = await perfilSupabase.auth.updateUser({
    data: { ...usuarioAtual.user_metadata, ...novosDados }
  });

  if (!error && data?.user) {
    usuarioAtual = data.user;
  }
  return { error };
}

// O curso fica só no user_metadata: a coluna 'instituicao' guarda a faculdade e não pode ser sobrescrita.
async function salvarNaTabelaAlunos(nome) {
  // Tenta atualizar/inserir usando id = usuarioAtual.id
  const { error: erroUpdateId } = await perfilSupabase
    .from('alunos')
    .update({ nome })
    .eq('id', usuarioAtual.id);

  if (!erroUpdateId) return { error: null };

  // Se não atualizou nenhuma linha, tenta inserir ou atualizar por user_id
  const { error: erroUpsert } = await perfilSupabase
    .from('alunos')
    .upsert([{ id: usuarioAtual.id, nome }], { onConflict: 'id' });

  if (!erroUpsert) return { error: null };

  const { error: erroUpdateUserId } = await perfilSupabase
    .from('alunos')
    .update({ nome })
    .eq('user_id', usuarioAtual.id);

  return { error: erroUpdateUserId };
}


// ---------------------------------------------------------------------------
// Dados do usuário na tela
// ---------------------------------------------------------------------------
function atualizarDadosNaTela() {
  const metadata = usuarioAtual.user_metadata || {};
  const nome = metadata.full_name || metadata.nome || usuarioAtual.email?.split('@')[0] || 'Usuário';
  const curso = metadata.course || 'Curso não informado';
  const iniciais = nome.substring(0, 2).toUpperCase();

  const campos = {
    userAvatarInitials: iniciais,
    headerUserName: nome,
    headerUserCourse: curso,
    cardAvatarInitials: iniciais,
    cardUserName: nome,
    cardUserCourse: curso
  };

  Object.entries(campos).forEach(([id, valor]) => {
    const el = byId(id);
    if (el) el.textContent = valor;
  });
}

function carregarPreferenciasEPrivacidade() {
  const meta = usuarioAtual.user_metadata || {};
  if (meta.study_goal && byId('studyGoalSelect')) {
    byId('studyGoalSelect').value = meta.study_goal;
  }
  if (meta.group_format && byId('groupFormatSelect')) {
    byId('groupFormatSelect').value = meta.group_format;
  }
  if (meta.privacy) {
    if (byId('privacyMatchSyllabus') && typeof meta.privacy.show_in_syllabus_matches === 'boolean') {
      byId('privacyMatchSyllabus').checked = meta.privacy.show_in_syllabus_matches;
    }
    if (byId('privacyStudyInvites') && typeof meta.privacy.allow_study_invites === 'boolean') {
      byId('privacyStudyInvites').checked = meta.privacy.allow_study_invites;
    }
    if (byId('privacyHideRatings') && typeof meta.privacy.hide_public_ratings === 'boolean') {
      byId('privacyHideRatings').checked = meta.privacy.hide_public_ratings;
    }
  }
}


// ---------------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------------
function carregarTagsSalvas() {
  const salvas = usuarioAtual.user_metadata?.tags;
  tagsUsuario = Array.isArray(salvas) ? [...salvas] : [];
  renderizarTags();
}

function renderizarTags() {
  const container = byId('tagsContainer');
  if (!container) return;
  container.replaceChildren();
  tagsUsuario.forEach(criarElementoTag);
}

function criarElementoTag(texto) {
  const container = byId('tagsContainer');
  if (!container) return;

  const span = document.createElement('span');
  span.className = 'tag-item';

  const remover = document.createElement('span');
  remover.className = 'remove-tag';
  remover.textContent = '✕';
  remover.addEventListener('click', () => removerTagEAtualizar(texto));

  span.append(`${texto} `, remover);
  container.appendChild(span);
}

async function adicionarTagAoBanco() {
  const input = byId('tagInput');
  if (!input) return;

  const valor = input.value.trim();
  if (!valor) return;

  if (tagsUsuario.includes(valor)) {
    input.value = '';
    return;
  }

  const { error } = await atualizarMetadados({ tags: [...tagsUsuario, valor] });

  if (error) {
    mostrarAviso(`Não foi possível salvar o tópico. ${traduzirErro(error.message)}`, 'erro');
    return;
  }

  carregarTagsSalvas();
  input.value = '';
  window.registrarAcaoAvaliacao?.('profile_tag_added');
}

async function removerTagEAtualizar(texto) {
    const tagsAnteriores = tagsUsuario;

    tagsUsuario = tagsUsuario.filter(
        (tag) => tag !== texto
    );

    renderizarTags();

    const { error } = await atualizarMetadados({
        tags: tagsUsuario
    });

    if (error) {
        tagsUsuario = tagsAnteriores;
        renderizarTags();

        mostrarAviso(`Não foi possível remover o tópico. ${traduzirErro(error.message)}`, 'erro');
        return;
    }

    window.registrarAcaoAvaliacao?.('profile_tag_removed');
}


// ---------------------------------------------------------------------------
// Menu e modal de perfil
// ---------------------------------------------------------------------------
function openProfileModal() {
  const modal = byId('profileModal');
  const menu = byId('profileMenu');
  const trigger = byId('profileMenuTrigger');

  if (menu) {
    menu.hidden = true;
    trigger?.setAttribute('aria-expanded', 'false');
  }
  if (modal) {
    modal.hidden = false;
    modal.style.display = 'flex';
    window.registrarAcaoAvaliacao?.('profile_edit_opened');
  }

  const meta = usuarioAtual.user_metadata || {};
  const inputName = byId('inputName');
  const inputCourse = byId('inputCourse');
  if (inputName) inputName.value = meta.full_name || meta.nome || '';
  if (inputCourse) inputCourse.value = meta.course || '';
}

function closeProfileModal() {
  const modal = byId('profileModal');
  if (modal) {
    modal.hidden = true;
    modal.style.display = 'none';
    window.registrarAcaoAvaliacao?.('profile_edit_closed');
  }
}

async function saveProfile() {
  window.registrarAcaoAvaliacao?.('profile_save_attempted');
  const inputName = byId('inputName');
  const inputCourse = byId('inputCourse');
  const novoNome = inputName ? inputName.value.trim() : '';
  const novoCurso = inputCourse ? inputCourse.value.trim() : '';

  if (!novoNome) {
    mostrarAviso('O nome não pode ficar vazio.', 'erro');
    return;
  }

  const { error: erroAuth } = await atualizarMetadados({
    full_name: novoNome,
    course: novoCurso
  });

  if (erroAuth) {
    window.registrarAcaoAvaliacao?.('profile_save_failed');
    mostrarAviso(`Não foi possível salvar o perfil. ${traduzirErro(erroAuth.message)}`, 'erro');
    return;
  }

  const { error: erroAlunos } = await salvarNaTabelaAlunos(novoNome);
  if (erroAlunos) {
    console.warn('Aviso ao sincronizar tabela alunos:', erroAlunos.message);
  }

  atualizarDadosNaTela();
  closeProfileModal();
  mostrarFeedback('Perfil atualizado com sucesso!');
  window.registrarAcaoAvaliacao?.('profile_saved');
}


// ---------------------------------------------------------------------------
// Logout
// ---------------------------------------------------------------------------
window.fazerLogout = async function () {
    await window.registrarAcaoAvaliacao?.('profile_logout_attempted');

    await perfilSupabase.auth.signOut();

    window.location.href = '/pages/login.html';
};

// ==========================================
// LOGS DE AVALIAÇÃO DE USABILIDADE - PERFIL
// ==========================================

document.addEventListener('DOMContentLoaded', () => {

    byId('studyGoalSelect')?.addEventListener('change', () => {
        window.registrarAcaoAvaliacao?.(
            'profile_study_goal_changed'
        );
    });

    byId('groupFormatSelect')?.addEventListener('change', () => {
        window.registrarAcaoAvaliacao?.(
            'profile_group_format_changed'
        );
    });

    const camposPrivacidade = [
        'privacyMatchSyllabus',
        'privacyStudyInvites',
        'privacyHideRatings'
    ];

    camposPrivacidade.forEach((id) => {
        byId(id)?.addEventListener('change', () => {
            window.registrarAcaoAvaliacao?.(
                'profile_privacy_changed'
            );
        });
    });

    byId('openSettingsBtn')?.addEventListener('click', () => {
        window.registrarAcaoAvaliacao?.(
            'profile_settings_attempted'
        );
        mostrarAviso('Configurações ainda estão em desenvolvimento.', 'info');
    });

});