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
const CURSO_PADRAO = 'Eng. Software • 4º P.';
const TAGS_PADRAO = ['POO', 'Back-end', 'Estrutura de Dados'];

// Estado da página
let usuarioAtual = null;
let tagsUsuario = [];

// Atalho para document.getElementById
const byId = (id) => document.getElementById(id);


// ---------------------------------------------------------------------------
// Inicialização
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  const { data: { session }, error } = await perfilSupabase.auth.getSession();

  // Sem sessão ativa: volta para o login
  if (error || !session) {
    window.location.href = '/pages/login.html';
    return;
  }
  usuarioAtual = session.user;

  atualizarDadosNaTela();
  carregarTagsSalvas();
});


// ---------------------------------------------------------------------------
// Persistência (user_metadata do Supabase Auth)
// ---------------------------------------------------------------------------

// Salva novos dados no user_metadata preservando os já existentes e,
// se der certo, mantém o usuário local sincronizado com o servidor.
async function atualizarMetadados(novosDados) {
  const { data, error } = await perfilSupabase.auth.updateUser({
    data: { ...usuarioAtual.user_metadata, ...novosDados }
  });

  if (!error && data?.user) {
    usuarioAtual = data.user;
  }
  return { error };
}


// ---------------------------------------------------------------------------
// Dados do usuário na tela
// ---------------------------------------------------------------------------
function atualizarDadosNaTela() {
  const metadata = usuarioAtual.user_metadata;
  const nome = metadata?.full_name || metadata?.nome || usuarioAtual.email?.split('@')[0] || 'Usuário';
  const curso = metadata?.course || metadata?.instituicao || CURSO_PADRAO;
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


// ---------------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------------

// Carrega as tags salvas do usuário (ou as padrão) e desenha na tela
function carregarTagsSalvas() {
  const salvas = usuarioAtual.user_metadata?.tags;
  tagsUsuario = Array.isArray(salvas) ? [...salvas] : [...TAGS_PADRAO];
  renderizarTags();
}

// Redesenha todas as tags a partir do estado (tagsUsuario)
function renderizarTags() {
  const container = byId('tagsContainer');
  if (!container) return;
  container.replaceChildren();
  tagsUsuario.forEach(criarElementoTag);
}

// Cria o elemento visual de uma tag.
// Usa textContent (não innerHTML), então o texto digitado nunca é interpretado como HTML.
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

  // Tag repetida: apenas limpa o campo
  if (tagsUsuario.includes(valor)) {
    input.value = '';
    return;
  }

  const { error } = await atualizarMetadados({ tags: [...tagsUsuario, valor] });

  if (error) {
    alert(`Erro ao salvar tag: ${error.message}`);
    return;
  }

  carregarTagsSalvas();
  input.value = '';
}

async function removerTagEAtualizar(texto) {
  // Remove da tela imediatamente, guardando a lista anterior caso o salvamento falhe
  const tagsAnteriores = tagsUsuario;
  tagsUsuario = tagsUsuario.filter((tag) => tag !== texto);
  renderizarTags();

  const { error } = await atualizarMetadados({ tags: tagsUsuario });

  if (error) {
    tagsUsuario = tagsAnteriores;
    renderizarTags();
    alert(`Erro ao remover tag: ${error.message}`);
  }
}

function addTagFromInput() {
  adicionarTagAoBanco();
}

function handleTagKeyPress(event) {
  if (event.key === 'Enter') {
    event.preventDefault();
    adicionarTagAoBanco();
  }
}


// ---------------------------------------------------------------------------
// Menu e modal de perfil
// ---------------------------------------------------------------------------
function toggleProfileMenu() {
  const menu = byId('profileMenu');
  if (!menu) return;
  menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
}

function openProfileModal() {
  const modal = byId('profileModal');
  const menu = byId('profileMenu');
  if (modal) modal.style.display = 'flex';
  if (menu) menu.style.display = 'none';

  const inputName = byId('inputName');
  const inputCourse = byId('inputCourse');
  if (inputName) inputName.value = usuarioAtual.user_metadata?.full_name || usuarioAtual.user_metadata?.nome || '';
  if (inputCourse) inputCourse.value = usuarioAtual.user_metadata?.course || usuarioAtual.user_metadata?.instituicao || '';
}

function closeProfileModal() {
  const modal = byId('profileModal');
  if (modal) modal.style.display = 'none';
}

async function saveProfile() {
  const inputName = byId('inputName');
  const inputCourse = byId('inputCourse');
  const novoNome = inputName ? inputName.value.trim() : '';
  const novoCurso = inputCourse ? inputCourse.value.trim() : '';

  if (!novoNome) {
    alert('O nome não pode estar vazio.');
    return;
  }

  const { error } = await atualizarMetadados({ full_name: novoNome, course: novoCurso });

  if (error) {
    alert(`Erro ao salvar os dados: ${error.message}`);
    return;
  }

  alert('Perfil atualizado com sucesso!');
  atualizarDadosNaTela();
  closeProfileModal();
}


// ---------------------------------------------------------------------------
// Logout
// ---------------------------------------------------------------------------
window.fazerLogout = async function () {
  await perfilSupabase.auth.signOut();
  window.location.href = '/pages/login.html';
};