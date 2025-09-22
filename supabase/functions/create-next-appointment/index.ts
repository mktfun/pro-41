import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { addMonths, addWeeks, addDays } from 'https://esm.sh/date-fns@2.29.3'

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  try {
    const { record: completedAppointment } = await req.json()

    if (!completedAppointment?.is_recurring || !completedAppointment?.recurrence_rule) {
      return new Response(
        JSON.stringify({ message: 'Agendamento não é recorrente. Nada a fazer.' }),
        { headers: { 'Content-Type': 'application/json' } }
      )
    }

    const lastDate = new Date(completedAppointment.date)
    let nextDate: Date

    switch (completedAppointment.recurrence_rule) {
      case 'daily':
        nextDate = addDays(lastDate, 1)
        break
      case 'weekly':
        nextDate = addWeeks(lastDate, 1)
        break
      case 'monthly':
        nextDate = addMonths(lastDate, 1)
        break
      default:
        throw new Error(`Regra de recorrência desconhecida: ${completedAppointment.recurrence_rule}`)
    }

    const newAppointment = {
      ...completedAppointment,
      id: undefined,
      created_at: undefined,
      updated_at: undefined,
      date: nextDate.toISOString().slice(0, 10),
      time: completedAppointment.time,
      status: 'Pendente',
      parent_appointment_id: completedAppointment.id,
    }
    delete (newAppointment as any).id
    delete (newAppointment as any).created_at
    delete (newAppointment as any).updated_at

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { error } = await supabaseAdmin.from('appointments').insert(newAppointment)

    if (error) throw error

    return new Response(
      JSON.stringify({ message: 'Próximo agendamento criado com sucesso.' }),
      { headers: { 'Content-Type': 'application/json' } }
    )
  } catch (err: any) {
    return new Response(String(err?.message ?? err), { status: 500 })
  }
})
