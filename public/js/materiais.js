const materiaisSupabase =
  window.CONECTA_AUTH?.supabase ||
  window.supabase.createClient(
    'https://ogpylujeroumxxhnpzwo.supabase.co',
    'sb_publishable_xN98jCv8nuTgBJoJN5wZXQ_3kb1F_MM'
  );

let usuarioAtualMateriais = null;

function openModal() {
  const modal = document.getElementById('uploadModal');
  if (modal) {
    modal.hidden = false;
    modal.style.display = 'flex';

    window.registrarAcaoAvaliacao?.('upload_modal_opened');
  }
}

function closeModal() {
  const modal = document.getElementById('uploadModal');
  if (modal) {
    modal.hidden = true;
    modal.style.display = 'none';

    window.registrarAcaoAvaliacao?.('upload_modal_closed');
  }
}

// Remove acentos e maiúsculas para "calculo" encontrar "Cálculo II"
function normalizar(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function filtrarMateriais() {
  const busca = normalizar(document.getElementById('buscaMateriais')?.value.trim() || '');
  const disciplina = document.getElementById('filtroDisciplina')?.value || '';
  const tipo = document.getElementById('filtroTipo')?.value || '';
  const instituicao = document.getElementById('filtroInstituicao')?.value || '';
  let visiveis = 0;

  document.querySelectorAll('.material-card').forEach(card => {
    const mostrar =
      (!busca || normalizar(card.textContent).includes(busca)) &&
      (!disciplina || card.dataset.disciplina === disciplina) &&
      (!tipo || card.dataset.tipo === tipo) &&
      (!instituicao || card.dataset.instituicao === instituicao);
    card.hidden = !mostrar;
    if (mostrar) visiveis++;
  });

  const aviso = document.getElementById('semResultados');
  if (aviso) aviso.hidden = visiveis > 0;
}

function openProfileModal() {
  const modal = document.getElementById('profileModal');
  const menu = document.getElementById('profileMenu');
  const trigger = document.getElementById('profileMenuTrigger');

  if (menu) {
    menu.hidden = true;
    trigger?.setAttribute('aria-expanded', 'false');
  }
  if (modal && usuarioAtualMateriais) {
    const meta = usuarioAtualMateriais.user_metadata || {};
    const nameInput = document.getElementById('inputName');
    const courseInput = document.getElementById('inputCourse');
    if (nameInput) {
      nameInput.value = meta.full_name || meta.nome || usuarioAtualMateriais.email?.split('@')[0] || '';
    }
    if (courseInput) {
      courseInput.value = meta.course || '';
    }
    modal.hidden = false;
    modal.style.display = 'flex';
  }
}

function closeProfileModal() {
  const modal = document.getElementById('profileModal');
  if (modal) {
    modal.hidden = true;
    modal.style.display = 'none';
  }
}

function atualizarHeaderMateriais(user) {
  const meta = user.user_metadata || {};
  const nome = meta.full_name || meta.nome || user.email?.split('@')[0] || 'Estudante';
  const curso = meta.course || meta.instituicao || 'Estudante';
  const iniciais = nome.substring(0, 2).toUpperCase();

  const avatarEl = document.getElementById('userAvatarInitials');
  const nameEl = document.getElementById('headerUserName');
  const courseEl = document.getElementById('headerUserCourse');

  if (avatarEl) avatarEl.textContent = iniciais;
  if (nameEl) nameEl.textContent = nome;
  if (courseEl) courseEl.textContent = curso;
}

document.addEventListener('DOMContentLoaded', async () => {
  const { data: { session }, error } = await materiaisSupabase.auth.getSession();
  if (error || !session) {
    window.location.href = '/pages/login.html';
    return;
  }

  usuarioAtualMateriais = session.user;
  atualizarHeaderMateriais(usuarioAtualMateriais);
  
  // ==========================================
  // LOGS DE AVALIAÇÃO - REPOSITÓRIO DE MATERIAIS
  // ==========================================

  // Registrar tentativa de pesquisa
  const campoBusca = document.getElementById('buscaMateriais');

  campoBusca?.addEventListener('input', filtrarMateriais);
  document.querySelectorAll('.filter-select')
    .forEach(filtro => filtro.addEventListener('change', filtrarMateriais));

  let tempoBusca;

  campoBusca?.addEventListener('input', () => {
    clearTimeout(tempoBusca);

    tempoBusca = setTimeout(() => {
      if (campoBusca.value.trim().length > 0) {
        window.registrarAcaoAvaliacao?.(
          'material_search_attempted'
        );
      }
    }, 1000);
  });

  // Registrar alteração dos filtros
  document.querySelectorAll('.filter-select').forEach(filtro => {
    filtro.addEventListener('change', () => {
      window.registrarAcaoAvaliacao?.(
        'material_filter_changed'
      );
    });
  });

  // Registrar seleção de arquivo
  document.getElementById('modalFileInput')
    ?.addEventListener('change', (event) => {
      if (event.target.files.length > 0) {
        window.registrarAcaoAvaliacao?.(
          'material_file_selected'
        );
      }
    });

  // Registrar tentativa de publicação
  document.querySelector('#uploadModal .modal-form')
    ?.addEventListener('submit', (event) => {
      event.preventDefault();

      window.registrarAcaoAvaliacao?.(
        'material_upload_attempted'
      );
      // shortcut: envio ainda não grava no Supabase, implementar com tabela + Storage (UC08)
      closeModal();
      mostrarAviso('O envio de materiais ainda está em desenvolvimento. Por enquanto, compartilhe o arquivo dentro de uma sala de estudos.', 'info');
    });

  // Registrar tentativa de download
  document.querySelectorAll('.material-card-footer a')
    .forEach(botao => {
      botao.addEventListener('click', () => {
        window.registrarAcaoAvaliacao?.(
          'material_download_attempted'
        );
      });
    });

  // FIM DOS LOGS DE AVALIAÇÃO

  document.getElementById('openUploadModalBtn')?.addEventListener('click', openModal);
  document.getElementById('closeUploadModalBtn')?.addEventListener('click', closeModal);
  document.getElementById('cancelUploadModalBtn')?.addEventListener('click', closeModal);

  const dropArea = document.getElementById('fileDropArea');
  const fileInput = document.getElementById('modalFileInput');
  if (dropArea && fileInput) {
    dropArea.addEventListener('click', () => fileInput.click());
  }

  const trigger = document.getElementById('profileMenuTrigger');
  const menu = document.getElementById('profileMenu');
  if (trigger && menu) {
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const abrir = menu.hidden;
      menu.hidden = !abrir;
      trigger.setAttribute('aria-expanded', String(abrir));
    });

    document.addEventListener('click', (e) => {
      if (!menu.hidden && !menu.contains(e.target) && !trigger.contains(e.target)) {
        menu.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  document.getElementById('openProfileModalMenuBtn')?.addEventListener('click', openProfileModal);
  document.getElementById('cancelProfileModalBtn')?.addEventListener('click', closeProfileModal);
  document.getElementById('openSettingsBtn')?.addEventListener('click', () => {
    mostrarAviso('Configurações ainda estão em desenvolvimento.', 'info');
  });

  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    await materiaisSupabase.auth.signOut();
    window.location.href = '/pages/login.html';
  });

  document.getElementById('editProfileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const novoNome = document.getElementById('inputName')?.value.trim();
    const novoCurso = document.getElementById('inputCourse')?.value.trim();
    if (!novoNome) return;

    const { data, error: errAuth } = await materiaisSupabase.auth.updateUser({
      data: {
        ...usuarioAtualMateriais.user_metadata,
        full_name: novoNome,
        course: novoCurso
      }
    });

    if (errAuth) {
      mostrarAviso(`Não foi possível salvar o perfil. ${traduzirErro(errAuth.message)}`, 'erro');
      return;
    }

    if (data?.user) {
      usuarioAtualMateriais = data.user;
    }
    atualizarHeaderMateriais(usuarioAtualMateriais);
    closeProfileModal();
    mostrarAviso('Perfil atualizado com sucesso!');
  });
});