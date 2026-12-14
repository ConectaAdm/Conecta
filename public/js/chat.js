const chatSupabase =
  window.CONECTA_AUTH?.supabase ||
  window.supabase.createClient(
    'https://ogpylujeroumxxhnpzwo.supabase.co',
    'sb_publishable_xN98jCv8nuTgBJoJN5wZXQ_3kb1F_MM'
  );

let salaAtualId = null;
let salaAtual = null;
let usuarioAtual = null;
let arquivoSelecionado = null;

document.addEventListener('DOMContentLoaded', async () => {
  const { data: { session }, error } = await chatSupabase.auth.getSession();
  if (error || !session) {
    window.location.href = '/pages/login.html';
    return;
  }
  usuarioAtual = session.user;

  await carregarPerfilHeader();
  await carregarSalas();

  // Capturar o input de arquivo quando selecionado
  const inputFile = document.getElementById('file-upload');
  if (inputFile) {
    inputFile.addEventListener('change', (e) => {
      arquivoSelecionado = e.target.files[0];
      if (arquivoSelecionado) {
         window.registrarAcaoAvaliacao?.('chat_file_selected');

        const textInput = document.querySelector('.chat-input-area input[type="text"]');
        if (textInput) {
          textInput.placeholder = `Arquivo anexado: ${arquivoSelecionado.name}`;
        }
      }
    });
  }

  // Evento do formulário de envio de mensagens e arquivos
  const chatForm = document.querySelector('.chat-input-area');
  if (chatForm) {
    chatForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = chatForm.querySelector('input[type="text"]');
      const conteudo = input ? input.value.trim() : '';

      if ((!conteudo && !arquivoSelecionado) || !salaAtualId) return;

      // Quem ainda não é membro entra na sala automaticamente ao enviar a primeira mensagem
      const eMembro = await verificarSeEMembro(salaAtualId, usuarioAtual.id);
      if (!eMembro && !(await entrarNaSala(salaAtualId))) return;

      const nomeUsuario =
        usuarioAtual.user_metadata?.nome ||
        usuarioAtual.user_metadata?.full_name ||
        usuarioAtual.email.split('@')[0];

      let arquivoUrl = null;
      let arquivoNome = null;

      // Se houver arquivo selecionado, faz o upload para o Supabase Storage
      if (arquivoSelecionado) {
        const fileExt = arquivoSelecionado.name.split('.').pop();
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
        const filePath = `${salaAtualId}/${fileName}`;

        const { error: uploadError } = await chatSupabase.storage
          .from('materiais-chat')
          .upload(filePath, arquivoSelecionado);

        if (uploadError) {
          console.error('Erro ao enviar arquivo:', uploadError);
          mostrarAviso('Não foi possível enviar o arquivo. Tente novamente em instantes.', 'erro');
          return;
        }

        // Obter a URL pública do arquivo
        const { data: publicUrlData } = chatSupabase.storage
          .from('materiais-chat')
          .getPublicUrl(filePath);

        arquivoUrl = publicUrlData.publicUrl;
        arquivoNome = arquivoSelecionado.name;
      }

      // Inserir a mensagem/material na tabela de mensagens
      const { error: err } = await chatSupabase.from('mensagens').insert([
        {
          sala_id: salaAtualId,
          user_id: usuarioAtual.id,
          user_nome: nomeUsuario,
          conteudo: conteudo || `Enviou um arquivo: ${arquivoNome}`,
          arquivo_url: arquivoUrl,
          arquivo_nome: arquivoNome,
        },
      ]);

      if (err) {
        console.error('Erro ao enviar mensagem:', err);
        mostrarAviso(`Não foi possível enviar a mensagem. ${traduzirErro(err.message)}`, 'erro');
      } else {
        if (conteudo) {
          window.registrarAcaoAvaliacao?.('message_sent');
        }

        if (arquivoUrl) {
          window.registrarAcaoAvaliacao?.('chat_file_shared');
        }
        if (input) {
          input.value = '';
          input.placeholder = 'Escreva sua dúvida ou mensagem...';
        }
        arquivoSelecionado = null;
        if (inputFile) inputFile.value = '';

        if (!eMembro) {
          await mudarSala(salaAtual); // carrega mensagens e participantes agora que é membro
        } else {
          await carregarMateriaisCompartilhados(salaAtualId);
        }
      }
    });
  }

  const btnCriarSala = document.querySelector('.sidebar-header .btn');
  if (btnCriarSala) {
    btnCriarSala.addEventListener('click', () => {
      document.getElementById('criarSalaModal').style.display = 'flex';

      window.registrarAcaoAvaliacao?.('room_create_modal_opened');
    });
  }
});

async function carregarPerfilHeader() {
  const avatarEl = document.getElementById('userAvatarInitials');
  const nameEl = document.getElementById('headerUserName');
  const courseEl = document.getElementById('headerUserCourse');

  let aluno = null;

  const { data: porId, error: erroId } = await chatSupabase
    .from('alunos')
    .select('nome, instituicao')
    .eq('id', usuarioAtual.id)
    .maybeSingle();

  if (erroId) {
    console.warn('Erro ao buscar aluno por id:', erroId.message);
  }

  if (porId) {
    aluno = porId;
  } else {
    const { data: porUserId, error: erroUserId } = await chatSupabase
      .from('alunos')
      .select('nome, instituicao')
      .eq('user_id', usuarioAtual.id)
      .maybeSingle();

    if (erroUserId) {
      console.warn('Erro ao buscar aluno por user_id:', erroUserId.message);
    }
    aluno = porUserId;
  }

  const nome =
    aluno?.nome ||
    usuarioAtual.user_metadata?.nome ||
    usuarioAtual.user_metadata?.full_name ||
    usuarioAtual.email.split('@')[0];

  const curso =
    usuarioAtual.user_metadata?.course ||
    aluno?.instituicao ||
    usuarioAtual.user_metadata?.instituicao ||
    'Estudante';

  const iniciais = nome.substring(0, 2).toUpperCase();

  if (nameEl) nameEl.textContent = nome;
  if (courseEl) courseEl.textContent = curso;
  if (avatarEl) avatarEl.textContent = iniciais;
}

async function carregarSalas() {
  const { data: salas, error } = await chatSupabase
    .from('salas')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Erro ao carregar salas:', error);
    return;
  }

  const chatListContainer = document.querySelector('.chat-list');
  if (!chatListContainer) return;
  chatListContainer.innerHTML = '';

  if (salas && salas.length > 0) {
    salas.forEach((sala, index) => {
      const item = document.createElement('div');
      item.className = `chat-item ${index === 0 ? 'active' : ''}`;
      item.innerHTML = `
        <div class="chat-item-icon">💻</div>
        <div class="chat-item-info">
          <h4>${escapeHtml(sala.nome)}</h4>
          <p>${escapeHtml(sala.topico || 'Sala de estudos')}</p>
        </div>
      `;
      item.addEventListener('click', () => {
        window.registrarAcaoAvaliacao?.('room_selected');
        document.querySelectorAll('.chat-item').forEach((el) => el.classList.remove('active'));
        item.classList.add('active');
        mudarSala(sala);
      });
      chatListContainer.appendChild(item);
    });

    mudarSala(salas[0]);
  } else {
    chatListContainer.innerHTML = '<p style="padding: 1rem; font-size: 0.85rem; color: #64748b;">Nenhuma sala criada.</p>';
  }
}

function fecharModalSala() {
  document.getElementById('criarSalaModal').style.display = 'none';
  document.getElementById('inputNomeSala').value = '';
  document.getElementById('inputTopicoSala').value = '';
}

async function salvarNovaSala() {
  const nome = document.getElementById('inputNomeSala').value.trim();
  const topico = document.getElementById('inputTopicoSala').value.trim();

  if (!nome) {
    mostrarAviso('Digite o nome da sala.', 'erro');
    return;
  }

  const { error } = await chatSupabase
    .from('salas')
    .insert([{ nome, topico: topico || 'Estudos gerais' }])
    .select();

  if (error) {
    console.error('Erro ao criar sala:', error);
    mostrarAviso(`Não foi possível criar a sala. ${traduzirErro(error.message)}`, 'erro');
  } else {
    window.registrarAcaoAvaliacao?.('room_created');

    fecharModalSala();
    await carregarSalas();
  }
}

async function verificarSeEMembro(salaId, userId) {
  const { data } = await chatSupabase
    .from('sala_membros')
    .select('*')
    .eq('sala_id', salaId)
    .eq('user_id', userId)
    .maybeSingle();
  return !!data;
}

async function mudarSala(sala) {
  salaAtual = sala;
  salaAtualId = sala.id;

  const chatHeaderTitle = document.querySelector('.chat-main .chat-header h2');
  const chatHeaderBadge = document.querySelector('.chat-main .chat-header .badge-topic');
  if (chatHeaderTitle) chatHeaderTitle.textContent = sala.nome;
  if (chatHeaderBadge) chatHeaderBadge.textContent = sala.topico || '';

  const eMembro = await verificarSeEMembro(sala.id, usuarioAtual.id);

  if (!eMembro) {
    const container = document.querySelector('.messages-container');
    container.innerHTML = `
      <div class="system-message" style="display: flex; flex-direction: column; gap: 0.8rem; align-items: center; padding: 2rem;">
        <span>Você ainda não participa da sala <strong>"${escapeHtml(sala.nome)}"</strong>.</span>
        <span>Clique em <strong>Entrar na Sala</strong> ou simplesmente escreva sua mensagem abaixo: você entra automaticamente.</span>
        <button type="button" class="btn btn-primary btn-sm btn-entrar-sala">🚀 Entrar na Sala</button>
      </div>
    `;
    // addEventListener em vez de onclick: nomes com aspas não quebram nem injetam código
    container.querySelector('.btn-entrar-sala').addEventListener('click', async () => {
      if (await entrarNaSala(sala.id)) await mudarSala(sala);
    });

    document.querySelector('.chat-details .user-list').innerHTML = '<li>🔒 Restrito a membros</li>';
    document.querySelector('.chat-details .shared-materials').innerHTML = '<p style="font-size: 0.8rem; color: #64748b; padding: 0.5rem;">Conteúdo restrito.</p>';
    return;
  }

  await carregarMensagens(sala.id);
  await carregarParticipantes(sala.id);
  await carregarMateriaisCompartilhados(sala.id);
  escutarTempoReal(sala.id);
}

// Registra o usuário como membro da sala. Retorna true se deu certo.
async function entrarNaSala(salaId) {
  const { data: aluno } = await chatSupabase
    .from('alunos')
    .select('nome')
    .eq('id', usuarioAtual.id)
    .maybeSingle();

  const nomeUsuario =
    aluno?.nome ||
    usuarioAtual.user_metadata?.nome ||
    usuarioAtual.user_metadata?.full_name ||
    usuarioAtual.email.split('@')[0];

  const { error } = await chatSupabase
    .from('sala_membros')
    .insert([{ sala_id: salaId, user_id: usuarioAtual.id, user_nome: nomeUsuario }]);

  if (error) {
    console.error('Erro ao entrar na sala:', error);
    mostrarAviso(`Não foi possível entrar na sala. ${traduzirErro(error.message)}`, 'erro');
    return false;
  }
  window.registrarAcaoAvaliacao?.('room_joined');
  mostrarAviso('Você entrou na sala! Agora pode conversar com o grupo.');
  return true;
}

window.sairDaSalaAtual = async function () {
  if (!salaAtualId) {
    mostrarAviso('Nenhuma sala selecionada.', 'erro');
    return;
  }

  const confirmar = confirm('Tem certeza que deseja sair desta sala de estudos?');
  if (!confirmar) return;

  const { error } = await chatSupabase
    .from('sala_membros')
    .delete()
    .eq('sala_id', salaAtualId)
    .eq('user_id', usuarioAtual.id);

  if (error) {
    console.error('Erro ao sair da sala:', error);
    mostrarAviso(`Não foi possível sair da sala. ${traduzirErro(error.message)}`, 'erro');
  } else {
    await window.registrarAcaoAvaliacao?.('room_left');
    mostrarAviso('Você saiu da sala.');
    setTimeout(() => window.location.reload(), 1200);
  }
};

window.fazerLogout = async function () {
  await chatSupabase.auth.signOut();
  window.location.href = '/pages/login.html';
};

async function carregarParticipantes(salaId) {
  const { data: membros, error } = await chatSupabase
    .from('sala_membros')
    .select('*')
    .eq('sala_id', salaId);

  const tituloParticipantes = document.querySelector('.chat-details .details-section h3');
  const listaParticipantes = document.querySelector('.chat-details .user-list');

  if (error || !membros) return;

  if (tituloParticipantes) {
    tituloParticipantes.textContent = `Participantes (${membros.length})`;
  }

  if (listaParticipantes) {
    listaParticipantes.innerHTML = '';
    membros.forEach((membro) => {
      const li = document.createElement('li');
      li.innerHTML = `<span class="status-dot online"></span> ${escapeHtml(membro.user_nome)}`;
      listaParticipantes.appendChild(li);
    });
  }
}

async function carregarMateriaisCompartilhados(salaId) {
  const containerMateriais = document.querySelector('.chat-details .shared-materials');
  if (!containerMateriais) return;

  const { data: mensagens, error } = await chatSupabase
    .from('mensagens')
    .select('*')
    .eq('sala_id', salaId)
    .not('arquivo_url', 'is', null)
    .order('created_at', { ascending: false });

  if (error || !mensagens || mensagens.length === 0) {
    containerMateriais.innerHTML = '<p style="font-size: 0.8rem; color: #64748b; padding: 0.5rem;">Nenhum material na sala.</p>';
    return;
  }

  containerMateriais.innerHTML = '';
  mensagens.forEach((msg) => {
    const div = document.createElement('div');
    div.style.cssText = 'padding: 0.4rem 0; border-bottom: 1px solid #f1f5f9; font-size: 0.85rem;';
    div.innerHTML = `
      <a href="${msg.arquivo_url}" target="_blank" style="color: #4f46e5; text-decoration: none; font-weight: 500; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHtml(msg.arquivo_nome)}">
        📄 ${escapeHtml(msg.arquivo_nome)}
      </a>
      <span style="font-size: 0.75rem; color: #94a3b8;">Por: ${escapeHtml(msg.user_nome)}</span>
    `;
    containerMateriais.appendChild(div);
  });
}

async function carregarMensagens(salaId) {
  const container = document.querySelector('.messages-container');
  container.innerHTML = `
    <div class="system-message">
      <span>Carregando mensagens...</span>
    </div>
  `;

  const { data: mensagens, error } = await chatSupabase
    .from('mensagens')
    .select('*')
    .eq('sala_id', salaId)
    .order('created_at', { ascending: true });

  container.innerHTML = `
    <div class="system-message">
      <span>Você entrou na sala de estudos</span>
    </div>
  `;

  if (error) return;

  if (mensagens && mensagens.length > 0) {
    mensagens.forEach((msg) => renderizarMensagem(msg));
  }
  container.scrollTop = container.scrollHeight;
}

let canalAtual = null;
function escutarTempoReal(salaId) {
  if (canalAtual) {
    chatSupabase.removeChannel(canalAtual);
  }

  canalAtual = chatSupabase
    .channel(`room:${salaId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'mensagens', filter: `sala_id=eq.${salaId}` },
      (payload) => {
        renderizarMensagem(payload.new);
        carregarMateriaisCompartilhados(salaId);
        const container = document.querySelector('.messages-container');
        container.scrollTop = container.scrollHeight;
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'sala_membros', filter: `sala_id=eq.${salaId}` },
      () => {
        carregarParticipantes(salaId);
      }
    )
    .subscribe();
}

function renderizarMensagem(msg) {
  const container = document.querySelector('.messages-container');
  const isOwn = msg.user_id === usuarioAtual.id;
  const hora = new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const iniciais = msg.user_nome ? msg.user_nome.substring(0, 2).toUpperCase() : 'US';

  const div = document.createElement('div');
  div.className = `message ${isOwn ? 'message-own' : ''}`;

  let anexoHtml = '';
  if (msg.arquivo_url) {
    anexoHtml = `
      <div style="margin-top: 0.4rem; background: rgba(0,0,0,0.04); padding: 0.5rem; border-radius: 6px;">
        <a href="${msg.arquivo_url}" target="_blank" style="color: inherit; font-weight: 600; text-decoration: underline; font-size: 0.85rem;">
          📎 Baixar/Ver: ${escapeHtml(msg.arquivo_nome)}
        </a>
      </div>
    `;
  }

  if (isOwn) {
    div.innerHTML = `
      <div class="message-content">
        <div class="message-header">
          <time>${hora}</time>
          <span class="user-name">Você</span>
        </div>
        <p>${escapeHtml(msg.conteudo)}</p>
        ${anexoHtml}
      </div>
    `;
  } else {
    div.innerHTML = `
      <div class="avatar">${iniciais}</div>
      <div class="message-content">
        <div class="message-header">
          <span class="user-name">${escapeHtml(msg.user_nome)}</span>
          <time>${hora}</time>
        </div>
        <p>${escapeHtml(msg.conteudo)}</p>
        ${anexoHtml}
      </div>
    `;
  }

  container.appendChild(div);
}

function escapeHtml(text) {
  if (!text) return '';
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}

function toggleProfileMenu() {
  const profileMenu = document.getElementById('profileMenu');
  if (profileMenu) {
    profileMenu.classList.toggle('show');
  }
}

document.addEventListener('click', (event) => {
  const linkArquivo = event.target.closest(
    '.shared-materials a, .messages-container a'
  );

  if (linkArquivo) {
    window.registrarAcaoAvaliacao?.(
      'chat_file_access_attempted'
    );
  }

  const botaoPomodoro = event.target.closest(
    '.chat-main .chat-header button'
  );

  if (botaoPomodoro) {
    window.registrarAcaoAvaliacao?.(
      'chat_pomodoro_attempted'
    );
  }
});