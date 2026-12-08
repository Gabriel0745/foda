import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// Configurações públicas da loja (nome, WhatsApp, aberta/fechada)
export function useConfig() {
  const [cfg, setCfg] = useState(null);
  useEffect(() => {
    if (!supabase) return;
    supabase.from('configuracoes').select('*').eq('id', 1).single().then(({ data }) => setCfg(data));
  }, []);
  return cfg;
}
