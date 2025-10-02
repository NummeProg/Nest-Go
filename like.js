const { createClient } = require('@supabase/supabase-js');

// Эти переменные нужно задать в Netlify > Site settings > Environment variables
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('SUPABASE_URL или SUPABASE_ANON_KEY не заданы');
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json' };

  try {
    if (event.httpMethod === 'GET') {
      const { data, error } = await supabase.from('likes').select('id, count');
      if (error) throw error;

      const likes = {};
      data.forEach(row => { likes[row.id] = row.count; });
      return { statusCode: 200, headers, body: JSON.stringify({ likes }) };
    }

    if (event.httpMethod === 'POST') {
      const body = JSON.parse(event.body || '{}');
      const { id } = body;

      if (!id) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'id required' }) };
      }

      // Попытка обновить или вставить
      const { data, error } = await supabase.rpc('upsert_like', { like_id: id });

      if (error) {
        // Если функция не создана — используем стандартный upsert
        const { data: existing } = await supabase.from('likes').select('count').eq('id', id).single();
        const newCount = existing ? existing.count + 1 : 1;
        await supabase.from('likes').upsert({ id, count: newCount }, { onConflict: 'id' });
        return { statusCode: 200, headers, body: JSON.stringify({ success: true, likes: newCount }) };
      }

      return { statusCode: 200, headers, body: JSON.stringify({ success: true, likes: data || 1 }) };
    }

    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  } catch (error) {
    console.error('Error in like function:', error);
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Internal error' }) };
  }
};