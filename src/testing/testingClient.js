
const { createClient } = require('@supabase/supabase-js');

// Credenciais do Supabase de avaliação
const url = process.env.TESTING_SUPABASE_URL;
const key = process.env.TESTING_SUPABASE_KEY;

// Verifica se as credenciais foram configuradas
if (!url || !key) {
    throw new Error(
        'Credenciais do Supabase de avaliação não configuradas.'
    );
}

// Cria a conexão com o banco de avaliação
const testingSupabase = createClient(url, key, {
    auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
    }
});

module.exports = testingSupabase;
