
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient(
  'https://lunzzmmdymivusdnhusi.supabase.co',
  'sb_publishable_sQ-Tm7rVfSiilI4WKJ_fYA_QtzYTrMm'
);

document.body.style.visibility = 'hidden';

const { data, error } = await supabase.auth.getSession();

if (error || !data.session) {
  window.location.replace('./index.html');
} else {
  document.body.style.visibility = 'visible';
}

