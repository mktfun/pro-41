// supabase/functions/create-next-appointment/index.ts
// VERSÃO FINAL E CORRIGIDA

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { addMonths, addWeeks, addDays } from 'https://esm.sh/date-fns@2.29.3'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { record: completedAppointment } = await req.json();

    if (!completedAppointment.is_recurring || !completedAppointment.recurrence_rule) {
      return new Response(JSON.stringify({ message: 'Agendamento não recorrente.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const lastDate = new Date(completedAppointment.date);
    let nextDate;

    switch (completedAppointment.recurrence_rule) {
      case 'daily': nextDate = addDays(lastDate, 1); break;
      case 'weekly': nextDate = addWeeks(lastDate, 1); break;
      case 'monthly': nextDate = addMonths(lastDate, 1); break;
      default: throw new Error(`Regra de recorrência desconhecida: ${completedAppointment.recurrence_rule}`);
    }
    
    const newAppointmentData = { ...completedAppointment };
    delete newAppointmentData.id;
    delete newAppointmentData.created_at;
    delete newAppointmentData.updated_at;

    const newAppointment = {
      ...newAppointmentData,
      date: nextDate.toISOString().split('T')[0],
      status: 'Pendente',
      parent_appointment_id: completedAppointment.id,
      // ===== A CORREÇÃO CRÍTICA ESTÁ AQUI =====
      // Garante que o novo agendamento também seja recorrente
      is_recurring: true,
      recurrence_rule: completedAppointment.recurrence_rule
      // ===========================================
    };

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data, error } = await supabaseAdmin.from('appointments').insert(newAppointment).select();
    if (error) { throw error; }

    return new Response(JSON.stringify({ message: 'Próximo agendamento criado.', data }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
})
