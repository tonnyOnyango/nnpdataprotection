const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const { createClient } = await import('@supabase/supabase-js');
const sb = createClient(url, key);
async function listAll(bucket, prefix='') {
  const out = [];
  const { data, error } = await sb.storage.from(bucket).list(prefix, { limit: 1000 });
  if (error) { console.log('list err', bucket, prefix, error.message); return out; }
  for (const item of data || []) {
    const path = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.id === null || item.metadata === null) {
      const sub = await listAll(bucket, path);
      out.push(...sub);
    } else {
      out.push(path);
    }
  }
  return out;
}
for (const b of ['complaint-attachments','consent-records','breach-attachments']) {
  const paths = await listAll(b);
  console.log(b, 'files:', paths.length);
  if (paths.length) {
    const { error } = await sb.storage.from(b).remove(paths);
    console.log(b, 'remove:', error?.message || 'ok');
  }
}
