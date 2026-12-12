import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

// Being logged in is not enough: the user must also be listed in public.admins.
// The database enforces the same rule, so this only decides what the page shows.
async function checkAdmin() {
  const { data, error } = await supabase.rpc('is_admin');
  if (error) throw error;
  return data === true;
}

export default function ProtectedRoute({ children, navigate }) {
  const [status, setStatus] = useState('loading'); // loading | allowed | denied | error

  useEffect(() => {
    let active = true;

    async function verify(session) {
      if (!session) {
        if (active) navigate('/login');
        return;
      }
      try {
        const isAdmin = await checkAdmin();
        if (active) setStatus(isAdmin ? 'allowed' : 'denied');
      } catch {
        if (active) setStatus('error');
      }
    }

    if (!isSupabaseConfigured) {
      navigate('/login');
      return undefined;
    }

    supabase.auth.getSession().then(({ data }) => verify(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) navigate('/login');
      else if (event === 'SIGNED_IN' || event === 'USER_UPDATED') verify(session);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [navigate]);

  async function signOut() {
    await supabase.auth.signOut();
    navigate('/login');
  }

  if (status === 'allowed') return children;
  if (status === 'loading') return <main className="route-loading">Checking admin access...</main>;
  return (
    <main className="route-loading">
      <p>{status === 'denied' ? 'This account does not have admin access.' : 'Could not check admin access. Please try again.'}</p>
      <button type="button" onClick={signOut}>Log out</button>
    </main>
  );
}
