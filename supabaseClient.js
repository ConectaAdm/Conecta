
// Cliente Supabase compartilhado: importe `supabase` onde precisar acessar o banco
import { createClient } from '@supabase/supabase-js';

// Lê as credenciais das variáveis de ambiente (nunca deixe chaves fixas no código)
const { SUPABASE_URL, SUPABASE_KEY } = process.env;

// Valida as variáveis logo na inicialização, com uma mensagem clara de qual está faltando
const missing = [
    ['SUPABASE_URL', SUPABASE_URL],
    ['SUPABASE_KEY', SUPABASE_KEY]
]
    .filter(([, value]) => !value)
    .map(([name]) => name);

if (missing.length > 0) {
    throw new Error(
        `Variáveis de ambiente ausentes: ${missing.join(', ')}. ` +
        'Defina-as no arquivo .env ou nas configurações do ambiente.'
    );
}

// Instância única do cliente (o módulo é carregado uma vez e reaproveitado em todo o projeto)
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
