const { createClient } = require('@supabase/supabase-js');

// Credenciais do Supabase de avaliação
const url = process.env.TESTING_SUPABASE_URL;
const key = process.env.TESTING_SUPABASE_KEY;

// Verifica individualmente as credenciais
if (!url) {
    throw new Error('TESTING_SUPABASE_URL não configurada.');
}

if (!key) {
    throw new Error('TESTING_SUPABASE_KEY não configurada.');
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