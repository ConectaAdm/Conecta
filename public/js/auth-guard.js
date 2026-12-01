const SUPABASE_URL = 'https://ogpylujeroumxxhnpzwo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xN98jCv8nuTgBJoJN5wZXQ_3kb1F_MM';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const LOGIN_PATH = '/pages/login.html';

function redirectToLogin() {
  const { pathname, search } = window.location;
  const isLoginPage = pathname.endsWith('/login.html') || pathname === '/login';
  if (isLoginPage) return;

  const returnUrl = encodeURIComponent(`${pathname}${search}`);
  window.location.replace(`${LOGIN_PATH}?redirect=${returnUrl}`);
}

async function getCurrentSession() {
  const { data, error } = await supabaseClient.auth.getSession();
  if (error || !data?.session) {
    redirectToLogin();
    return null;
  }
  return data.session;
}

// Helper para buscar o perfil do próprio usuário logado
// Ajuste o nome da tabela ('profiles') e as colunas conforme seu banco no Supabase
async function getMyProfile(tableName = 'profiles') {
  const session = await getCurrentSession();
  if (!session) return null;

  const user = session.user;
  const { data, error } = await supabaseClient
    .from(tableName)
    .select('*')
    .eq('id', user.id)
    .single();

  if (error) {
    console.warn('Perfil não encontrado na tabela, usando metadados do Auth:', error.message);
    return {
      id: user.id,
      email: user.email,
      nome: user.user_metadata?.full_name || user.user_metadata?.name || '',
    };
  }

  return { ...data, email: user.email };
}

// Helper para a página de Perfil alterar apenas os dados do próprio usuário
async function updateMyProfile(updates, tableName = 'profiles') {
  const session = await getCurrentSession();
  if (!session) return { error: new Error('Não autenticado') };

  const userId = session.user.id;

  // Nunca permite alterar id ou email por aqui direto sem fluxo próprio
  const safeUpdates = { ...updates };
  delete safeUpdates.id;
  delete safeUpdates.email;

  const { data, error } = await supabaseClient
    .from(tableName)
    .update(safeUpdates)
    .eq('id', userId)
    .select()
    .single();

  return { data, error };
}

window.CONECTA_AUTH = {
  supabase: supabaseClient,
  getSession: getCurrentSession,
  getMyProfile,
  updateMyProfile,
};

// Executa imediatamente ao carregar a página
getCurrentSession();

// Redireciona se o usuário sair ou a sessão cair
supabaseClient.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT' || !session) {
    redirectToLogin();
  }
});