/* Pointage chantiers — logique de l'application */
(function () {
  'use strict';

  const CLE = 'pointage-chantiers-v1';
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const VAL = { P: 1, D: 1, 'P/2': 0.5, 'D/2': 0.5 };

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------- Stockage ----------
  function charger() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(CLE)); } catch (e) { d = null; }
    if (!d || !Array.isArray(d.pointages)) {
      d = {
        pointages: [],
        catalogue: [],
        reglages: { tauxPresentiel: 0, tauxDistanciel: 0 },
      };
    }
    d.catalogue = d.catalogue || [];
    d.reglages = Object.assign({ tauxPresentiel: 0, tauxDistanciel: 0 }, d.reglages || {});
    return d;
  }
  function sauver() {
    try { localStorage.setItem(CLE, JSON.stringify(etat)); }
    catch (e) { toast("Impossible d'enregistrer sur cet appareil"); }
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  let etat = charger();
  sauver();

  const auj = new Date();
  let annee = auj.getFullYear(), mois = auj.getMonth();
  let typeChoisi = 'P';
  let enEdition = null;

  // ---------- Catalogue des chantiers ----------
  function catalogue() {
    const m = new Map();
    const add = (c) => {
      const num = (c.numChantier || '').trim(), nom = (c.nomChantier || '').trim();
      if (!num && !nom) return;
      m.set(`${(c.entreprise || '').trim().toUpperCase()}|${num || nom}`, {
        entreprise: (c.entreprise || '').trim().toUpperCase(), numChantier: num, nomChantier: nom,
      });
    };
    etat.catalogue.forEach(add);
    // les pointages les plus récents écrasent le nom (ex. chantier renommé)
    [...etat.pointages].sort((a, b) => a.date.localeCompare(b.date)).forEach(add);
    return [...m.values()];
  }

  function recents() {
    const vus = new Set(), out = [];
    for (const p of [...etat.pointages].sort((a, b) => b.date.localeCompare(a.date))) {
      const k = `${p.entreprise}|${p.numChantier}|${p.nomChantier}`;
      if (vus.has(k)) continue;
      vus.add(k); out.push(p);
      if (out.length >= 4) break;
    }
    return out;
  }

  function remplirListes() {
    const cat = catalogue();
    const opt = (v, lab) => `<option value="${esc(v)}">${lab ? esc(lab) : ''}</option>`;
    const ents = [...new Set([...cat.map((c) => c.entreprise)])];
    $('lEntreprises').innerHTML = ents.map((e) => opt(e)).join('');
    $('lNums').innerHTML = cat.filter((c) => c.numChantier).map((c) => opt(c.numChantier, `${c.nomChantier} (${c.entreprise})`)).join('');
    $('lNoms').innerHTML = cat.filter((c) => c.nomChantier).map((c) => opt(c.nomChantier, `${c.numChantier} (${c.entreprise})`)).join('');
    $('recents').innerHTML = recents().map((p, i) =>
      `<button type="button" data-i="${i}">${esc(p.numChantier || '')} ${esc(p.nomChantier || '')}</button>`).join('');
    const rec = recents();
    $('recents').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      const p = rec[Number(b.dataset.i)];
      $('fEntreprise').value = p.entreprise; $('fNum').value = p.numChantier; $('fNom').value = p.nomChantier;
      majAlerte();
    }));
  }

  function completerDepuis(champ) {
    const cat = catalogue();
    const v = $(champ).value.trim();
    if (!v) return;
    const c = champ === 'fNum'
      ? cat.find((x) => x.numChantier.toLowerCase() === v.toLowerCase())
      : cat.find((x) => x.nomChantier.toLowerCase() === v.toLowerCase());
    if (!c) return;
    if (champ === 'fNum') $('fNom').value = c.nomChantier;
    else $('fNum').value = c.numChantier;
    $('fEntreprise').value = c.entreprise;
  }

  // ---------- Formulaire ----------
  function choisirType(t) {
    typeChoisi = t;
    document.querySelectorAll('#types button').forEach((b) => b.classList.toggle('actif', b.dataset.t === t));
    majAlerte();
  }

  function totalJour(date, saufId) {
    return etat.pointages.filter((p) => p.date === date && p.id !== saufId)
      .reduce((s, p) => s + (VAL[p.type] || 0), 0);
  }

  function majAlerte() {
    const date = $('fDate').value;
    const deja = date ? totalJour(date, enEdition) : 0;
    const total = deja + (VAL[typeChoisi] || 0);
    const a = $('alerteJour');
    if (date && total > 1) {
      a.hidden = false;
      a.textContent = `Attention : ce jour totaliserait ${String(total).replace('.', ',')} journée(s).`;
    } else if (date && deja > 0) {
      a.hidden = false;
      a.textContent = `Déjà ${String(deja).replace('.', ',')} journée pointée ce jour-là.`;
    } else a.hidden = true;
  }

  function viderForm(garderDate) {
    enEdition = null;
    if (!garderDate) $('fDate').value = isoDate(new Date());
    $('fCom').value = '';
    $('bandeauEdition').classList.remove('on');
    $('supprimer').hidden = true;
    $('enregistrer').textContent = 'Enregistrer';
    majAlerte();
  }

  function editer(id) {
    const p = etat.pointages.find((x) => x.id === id);
    if (!p) return;
    enEdition = id;
    $('fDate').value = p.date; $('fEntreprise').value = p.entreprise;
    $('fNum').value = p.numChantier; $('fNom').value = p.nomChantier; $('fCom').value = p.commentaire || '';
    choisirType(p.type);
    $('bandeauEdition').classList.add('on');
    $('supprimer').hidden = false;
    $('enregistrer').textContent = 'Enregistrer les modifications';
    $('carteForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function enregistrer() {
    const p = {
      date: $('fDate').value,
      entreprise: $('fEntreprise').value.trim().toUpperCase(),
      numChantier: $('fNum').value.trim(),
      nomChantier: $('fNom').value.trim(),
      type: typeChoisi,
      commentaire: $('fCom').value.trim(),
    };
    if (!p.date) return toast('Indique la date');
    if (!p.entreprise) return toast("Indique l'entreprise");
    if (!p.numChantier && !p.nomChantier) return toast('Indique le chantier');
    if (enEdition) {
      Object.assign(etat.pointages.find((x) => x.id === enEdition), p);
      toast('Pointage modifié');
    } else {
      etat.pointages.push({ id: uid(), ...p });
      toast('Pointage enregistré');
    }
    sauver();
    const d = new Date(p.date + 'T12:00:00');
    annee = d.getFullYear(); mois = d.getMonth();
    viderForm(true);
    rendu();
  }

  function supprimer() {
    if (!enEdition) return;
    if (!confirm('Supprimer ce pointage ?')) return;
    etat.pointages = etat.pointages.filter((x) => x.id !== enEdition);
    sauver(); viderForm(true); rendu(); toast('Pointage supprimé');
  }

  // ---------- Liste du mois ----------
  function rendu() {
    const lib = `${ExportPointage.MOIS[mois]} ${annee}`;
    $('moisLib').textContent = lib;
    $('titreMois').textContent = lib;
    const pref = `${annee}-${pad(mois + 1)}-`;
    const duMois = etat.pointages.filter((p) => p.date.startsWith(pref))
      .sort((a, b) => a.date.localeCompare(b.date) || a.entreprise.localeCompare(b.entreprise));

    let jp = 0, jd = 0;
    duMois.forEach((p) => { if (p.type[0] === 'P') jp += VAL[p.type]; else jd += VAL[p.type]; });
    const montant = jp * etat.reglages.tauxPresentiel + jd * etat.reglages.tauxDistanciel;
    const nf = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
    $('totP').textContent = nf(jp); $('totD').textContent = nf(jd);
    $('totM').textContent = montant.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

    if (!duMois.length) { $('liste').innerHTML = '<div class="vide">Aucun pointage ce mois-ci.</div>'; remplirListes(); return; }
    const parJour = new Map();
    duMois.forEach((p) => { if (!parJour.has(p.date)) parJour.set(p.date, []); parJour.get(p.date).push(p); });
    $('liste').innerHTML = [...parJour.entries()].reverse().map(([date, ps]) => {
      const d = new Date(date + 'T12:00:00');
      const titre = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
      return `<div class="jour"><div class="date">${titre}</div>${ps.map((p) => `
        <div class="entree" data-id="${p.id}">
          <span class="badge ${p.type[0]}">${p.type}</span>
          <div class="txt"><div class="t1">${esc(p.numChantier)} ${p.numChantier && p.nomChantier ? '–' : ''} ${esc(p.nomChantier)}</div>
          <div class="t2">${esc(p.entreprise)}${p.commentaire ? ' · ' + esc(p.commentaire) : ''}</div></div>
        </div>`).join('')}</div>`;
    }).join('');
    $('liste').querySelectorAll('.entree').forEach((el) => el.addEventListener('click', () => editer(el.dataset.id)));
    remplirListes();
  }

  // ---------- Export ----------
  async function livrer(wb, nomFichier) {
    const buf = await wb.xlsx.writeBuffer();
    const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const fichier = new File([buf], nomFichier, { type });
    // Sur téléphone : feuille de partage (OneDrive, mail…) ; sinon téléchargement
    const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
    if (mobile && navigator.canShare && navigator.canShare({ files: [fichier] })) {
      try { await navigator.share({ files: [fichier], title: nomFichier }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(new Blob([buf], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = nomFichier; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 2000);
    toast(`${nomFichier} téléchargé`);
  }

  async function exporterMois() {
    try {
      const wb = ExportPointage.classeurMois(ExcelJS, annee, mois, etat.pointages, etat.reglages);
      await livrer(wb, `Repartition_chantiers_${annee}_${pad(mois + 1)}_${ExportPointage.MOIS[mois]}.xlsx`);
    } catch (e) { console.error(e); toast("Erreur pendant l'export"); }
  }
  async function exporterAnnee() {
    try {
      const wb = ExportPointage.classeurAnnee(ExcelJS, annee, etat.pointages, etat.reglages);
      await livrer(wb, `Repartition_chantiers_${annee}.xlsx`);
    } catch (e) { console.error(e); toast("Erreur pendant l'export"); }
  }

  // ---------- Sauvegarde ----------
  function telechargerSauvegarde() {
    const blob = new Blob([JSON.stringify(etat, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pointage_sauvegarde_${isoDate(new Date())}.json`;
    document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 1000);
  }
  function restaurer(fichier) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!Array.isArray(d.pointages)) throw new Error('format');
        if (!confirm(`Remplacer les données actuelles par cette sauvegarde (${d.pointages.length} pointages) ?`)) return;
        localStorage.setItem(CLE, JSON.stringify(d));
        etat = charger(); majReglages(); rendu(); toast('Sauvegarde restaurée');
      } catch (e) { toast('Fichier de sauvegarde invalide'); }
    };
    r.readAsText(fichier);
  }
  function majReglages() {
    $('tauxP').value = etat.reglages.tauxPresentiel;
    $('tauxD').value = etat.reglages.tauxDistanciel;
  }

  // ---------- Utilitaires ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  let tTimer;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(tTimer); tTimer = setTimeout(() => t.classList.remove('on'), 2200);
  }

  // ---------- Branchements ----------
  document.querySelectorAll('#types button').forEach((b) => b.addEventListener('click', () => choisirType(b.dataset.t)));
  $('fNum').addEventListener('change', () => completerDepuis('fNum'));
  $('fNom').addEventListener('change', () => completerDepuis('fNom'));
  $('fDate').addEventListener('change', majAlerte);
  $('enregistrer').addEventListener('click', enregistrer);
  $('supprimer').addEventListener('click', supprimer);
  $('annulerEdition').addEventListener('click', () => viderForm(false));
  $('moisPrec').addEventListener('click', () => { mois--; if (mois < 0) { mois = 11; annee--; } rendu(); });
  $('moisSuiv').addEventListener('click', () => { mois++; if (mois > 11) { mois = 0; annee++; } rendu(); });
  $('exportMois').addEventListener('click', exporterMois);
  $('exportAnnee').addEventListener('click', exporterAnnee);
  $('sauver').addEventListener('click', telechargerSauvegarde);
  $('restaurerBtn').addEventListener('click', () => $('restaurer').click());
  $('restaurer').addEventListener('change', (e) => { if (e.target.files[0]) restaurer(e.target.files[0]); e.target.value = ''; });
  ['tauxP', 'tauxD'].forEach((id) => $(id).addEventListener('change', () => {
    etat.reglages.tauxPresentiel = Number($('tauxP').value) || 0;
    etat.reglages.tauxDistanciel = Number($('tauxD').value) || 0;
    sauver(); rendu();
  }));

  // Démarrage
  $('fDate').value = isoDate(new Date());
  const dernier = recents()[0];
  if (dernier) { $('fEntreprise').value = dernier.entreprise; $('fNum').value = dernier.numChantier; $('fNom').value = dernier.nomChantier; }
  choisirType('P');
  majReglages();
  rendu();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
