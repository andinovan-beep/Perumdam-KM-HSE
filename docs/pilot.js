'use strict';

const get = id => document.getElementById(id);
const statusMessage = get('status');
const signIn = get('sign-in');
const reportForm = get('report-form');
const reportList = get('report-list');
const showStatus = text => { statusMessage.textContent = text; };

if (!window.supabase) {
  signIn.querySelector('button').disabled = true;
  showStatus('Layanan masuk gagal dimuat. Muat ulang halaman.');
} else {
  startPilot();
}

function startPilot() {
  const client = window.supabase.createClient(
    'https://zydwononwlegkjkpgjkb.supabase.co',
    'sb_publishable_K5muYVkFTT2ExqmD46XE0Q_ufd4zCtP',
    { auth: { storageKey: 'perumdam-hse-pilot-auth' } }
  );
  const dateFormat = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Makassar'
  });
  let currentMember;
  let displayedUserId;
  let sessionVersion = 0;
  let draftId;

  async function loadReports(version) {
    const { data, error } = await client.from('hse_pilot_reports')
      .select('id,title,area,description,ticket,occurred_at,owner_id')
      .order('created_at', { ascending: false })
      .limit(100);
    if (version !== sessionVersion) return;
    if (error) {
      reportList.replaceChildren();
      showStatus('Draf gagal dimuat.');
      return;
    }
    reportList.replaceChildren();
    if (!data.length) reportList.append('Belum ada draf.');
    for (const report of data) {
      const card = document.createElement('article');
      card.className = 'finding';
      const title = document.createElement('h3');
      title.textContent = report.title;
      const date = document.createElement('p');
      date.textContent = report.area + ' · ' + dateFormat.format(new Date(report.occurred_at)) + ' WITA';
      const description = document.createElement('p');
      description.className = 'record-description';
      description.textContent = report.description;
      card.append(title, date, description);
      if (report.ticket) {
        const ticket = document.createElement('p');
        ticket.textContent = 'SPK / tiket ' + report.ticket;
        card.append(ticket);
      }
      if (currentMember?.role === 'member' && currentMember.user_id === report.owner_id) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Hapus draf';
        remove.onclick = async () => {
          if (!confirm('Hapus draf “' + report.title + '”?')) return;
          remove.disabled = true;
          try {
            const { data: removed, error } = await client.from('hse_pilot_reports')
              .delete().eq('id', report.id).select('id').maybeSingle();
            if (version !== sessionVersion) return;
            showStatus(!error && removed ? 'Draf dihapus.' : 'Draf gagal dihapus atau sudah tidak tersedia.');
            await loadReports(version);
          } finally {
            remove.disabled = false;
          }
        };
        card.append(remove);
      }
      reportList.append(card);
    }
  }

  async function showSession(session) {
    const userId = session?.user.id ?? null;
    if (userId === displayedUserId) return;
    displayedUserId = userId;
    const version = ++sessionVersion;
    currentMember = null;
    draftId = undefined;
    reportForm.reset();
    reportForm.hidden = true;
    reportList.replaceChildren();
    get('sign-in-panel').hidden = Boolean(session);
    get('reports-panel').hidden = !session;
    if (!session) { showStatus(''); return; }
    showStatus('Memeriksa akses…');
    const { data, error } = await client.from('hse_pilot_members')
      .select('user_id,role,active').eq('user_id', session.user.id).maybeSingle();
    if (version !== sessionVersion) return;
    if (error || !data?.active) {
      showStatus(error ? 'Ruang kerja belum dapat dimuat.' : 'Akun ini belum memiliki akses ruang kerja.');
      return;
    }
    currentMember = data;
    reportForm.hidden = data.role !== 'member';
    showStatus('');
    await loadReports(version);
  }

  client.auth.onAuthStateChange((event, session) => {
    if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
      setTimeout(() => { void showSession(session); }, 0);
    }
  });

  signIn.onsubmit = async event => {
    event.preventDefault();
    const submit = signIn.querySelector('button');
    submit.disabled = true;
    try {
      const { error } = await client.auth.signInWithPassword({
        email: signIn.elements.email.value.trim(),
        password: signIn.elements.password.value
      });
      if (error) showStatus('Gagal masuk. Periksa email dan kata sandi.');
    } finally {
      signIn.elements.password.value = '';
      submit.disabled = false;
    }
  };

  get('sign-out').onclick = async () => {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) showStatus('Gagal keluar. Coba lagi.');
  };

  reportForm.onsubmit = async event => {
    event.preventDefault();
    if (currentMember?.role !== 'member') return;
    const version = sessionVersion;
    const submit = reportForm.querySelector('button');
    if (submit.disabled) return;
    const values = Object.fromEntries(new FormData(reportForm));
    const report = {
      id: draftId ??= crypto.randomUUID(),
      title: values.title.trim(),
      area: values.area.trim(),
      description: values.description.trim(),
      ticket: values.ticket.trim(),
      occurred_at: values.occurred_at + '+08:00'
    };
    submit.disabled = true;
    try {
      let { error } = await client.from('hse_pilot_reports').insert(report);
      if (error?.code === '23505') {
        const existing = await client.from('hse_pilot_reports').select('id')
          .eq('id', report.id).eq('owner_id', currentMember?.user_id).maybeSingle();
        if (existing.data) error = null;
      }
      if (version !== sessionVersion) return;
      if (error) {
        showStatus('Draf gagal disimpan. Periksa isian dan coba lagi.');
        return;
      }
      draftId = undefined;
      reportForm.reset();
      showStatus('Draf tersimpan.');
      await loadReports(version);
    } finally {
      submit.disabled = false;
    }
  };
}
