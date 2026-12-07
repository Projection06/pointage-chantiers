/* Pointage chantiers — génération du tableau "Répartition chantiers" (ExcelJS)
   Reprend la mise en page de Repartition_chantiers_<année>.xlsx :
   une feuille par mois, blocs par entreprise, P / D / P/2 / D/2, totaux et montants. */
(function (root) {
  'use strict';

  const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet',
    'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

  // Blocs (ordre, nb de lignes mini) : définis dans les réglages (reglages.blocs)
  const BLOC_DIVERS = { nom: 'DIVERS', lignes: 4 };

  const GRIS = 'FFD9D9D9';
  const GRIS_FERIE = 'FFBFBFBF';
  const VERT = 'FF92D050';
  const ORANGE = 'FFFFC000';

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 86400000 + 1) / 7);
  }

  function paques(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, mo - 1, da);
  }

  function joursFeries(y) {
    const p = paques(y);
    const plus = (n) => { const d = new Date(p); d.setDate(d.getDate() + n); return iso(d); };
    return new Set([`${y}-01-01`, plus(1), `${y}-05-01`, `${y}-05-08`, plus(39), plus(50),
      `${y}-07-14`, `${y}-08-15`, `${y}-11-01`, `${y}-11-11`, `${y}-12-25`]);
  }

  function libelleChantier(p) {
    const num = (p.numChantier || '').trim();
    const nom = (p.nomChantier || '').trim();
    return num && nom ? `${num} - ${nom}` : (num || nom || '(sans nom)');
  }

  function colLetter(n) {
    let s = '';
    while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }

  /** Ajoute la feuille d'un mois au classeur. month : 0-11 */
  function ajouterFeuilleMois(wb, year, month, pointages, reglages) {
    const tauxD = Number(reglages.tauxDistanciel) || 0;
    const tauxP = Number(reglages.tauxPresentiel) || 0;
    const prefixe = `${year}-${pad(month + 1)}-`;
    const duMois = pointages.filter((p) => p.date && p.date.startsWith(prefixe));
    const feries = joursFeries(year);

    // Colonnes jours : jours ouvrés + week-ends pointés
    const datesPointees = new Set(duMois.map((p) => p.date));
    const jours = [];
    const nb = new Date(year, month + 1, 0).getDate();
    for (let j = 1; j <= nb; j++) {
      const d = new Date(year, month, j);
      const we = d.getDay() === 0 || d.getDay() === 6;
      if (!we || datesPointees.has(iso(d))) jours.push(d);
    }

    // Blocs : entreprises du tableau d'origine, puis les autres, DIVERS en dernier
    const parEntreprise = new Map();
    for (const p of duMois) {
      const e = (p.entreprise || 'DIVERS').trim().toUpperCase() || 'DIVERS';
      if (!parEntreprise.has(e)) parEntreprise.set(e, new Map());
      const lib = libelleChantier(p);
      const m = parEntreprise.get(e);
      if (!m.has(lib)) m.set(lib, []);
      m.get(lib).push(p);
    }
    const blocs = (reglages.blocs || []).filter((b) => b.nom.toUpperCase() !== 'DIVERS')
      .map((b) => ({ nom: b.nom.toUpperCase(), lignes: Number(b.lignes) || 3 }));
    for (const e of parEntreprise.keys()) {
      if (e !== 'DIVERS' && !blocs.some((b) => b.nom === e)) blocs.push({ nom: e, lignes: 3 });
    }
    blocs.push({ ...BLOC_DIVERS });
    for (const b of blocs) {
      const ch = parEntreprise.get(b.nom);
      b.chantiers = ch ? [...ch.entries()].sort((x, y) => x[0].localeCompare(y[0], 'fr')) : [];
      b.lignes = Math.max(b.lignes, b.chantiers.length);
    }

    const nomFeuille = `${MOIS[month]} ${year}`;
    const ws = wb.addWorksheet(nomFeuille, {
      views: [{ state: 'frozen', xSplit: 2, ySplit: 3 }],
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1, paperSize: 9 },
    });

    const C0 = 3;                       // première colonne jour (C)
    const CL = C0 + jours.length - 1;   // dernière colonne jour
    const cP = CL + 1, cD = CL + 2, cM = CL + 3, cT = CL + 4, cTL = CL + 5;
    const L = colLetter;
    const fin = 4 + blocs.reduce((s, b) => s + b.lignes, 0) - 1; // dernière ligne chantier
    const rTot = fin + 1;

    const font = (bold, size) => ({ name: 'Arial', size: size || 9, bold: !!bold });
    const thin = { style: 'thin' }, med = { style: 'medium' };
    const cadre = { top: thin, left: thin, bottom: thin, right: thin };
    const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
    const centre = { horizontal: 'center', vertical: 'middle' };

    // Largeurs
    ws.getColumn(1).width = 9;
    ws.getColumn(2).width = 20;
    for (let c = C0; c <= CL; c++) ws.getColumn(c).width = 5;
    for (const c of [cP, cD, cM]) ws.getColumn(c).width = 11;
    ws.getColumn(cT).width = 16;
    ws.getRow(1).height = 26.25;

    // Ligne 1
    ws.getCell(1, 1).value = reglages.titre || '';
    ws.getCell(1, 1).font = font(true, 20);
    ws.mergeCells(1, C0, 1, CL);
    const titre = ws.getCell(1, C0);
    titre.value = `Heures et répartition - ${nomFeuille}`;
    titre.font = font(true, 12);
    titre.alignment = { horizontal: 'center' };
    ws.getCell(1, cT).value = 'Taux Journalier (€/J)';
    ws.getCell(1, cT).font = font(true, 9);

    // Lignes 2-3 : en-têtes
    const entete = (r, c, v) => {
      const x = ws.getCell(r, c); x.value = v; x.font = font(true); x.alignment = centre; x.border = cadre;
    };
    entete(2, 2, 'Semaine');
    entete(3, 2, 'Date / N° Chantier');
    let debut = 0;
    for (let i = 0; i <= jours.length; i++) {
      if (i === jours.length || (i > debut && isoWeek(jours[i]) !== isoWeek(jours[debut]))) {
        const c1 = C0 + debut, c2 = C0 + i - 1;
        if (c2 > c1) ws.mergeCells(2, c1, 2, c2);
        entete(2, c1, `Semaine ${isoWeek(jours[debut])}`);
        for (let c = c1 + 1; c <= c2; c++) ws.getCell(2, c).border = cadre;
        debut = i;
      }
    }
    jours.forEach((d, i) => entete(3, C0 + i, d.getDate()));
    [[cP, 'Présentiel (j)'], [cD, 'Distanciel (j)'], [cM, 'Montant (€)']].forEach(([c, v]) => {
      ws.mergeCells(2, c, 3, c); entete(2, c, v); ws.getCell(3, c).border = cadre;
    });
    const taux = (r, v, couleur, lib) => {
      const x = ws.getCell(r, cT);
      x.value = v; x.font = font(true); x.fill = fill(couleur); x.border = cadre; x.numFmt = '#,##0.00';
      ws.getCell(r, cTL).value = lib; ws.getCell(r, cTL).font = font(false);
    };
    taux(2, tauxD, ORANGE, 'Distanciel');
    taux(3, tauxP, VERT, 'Présentiel');
    const refD = `$${L(cT)}$2`, refP = `$${L(cT)}$3`;

    // Blocs entreprises
    const colJour = new Map(jours.map((d, i) => [iso(d), C0 + i]));
    let r = 4;
    for (const b of blocs) {
      const r1 = r, r2 = r + b.lignes - 1;
      if (r2 > r1) ws.mergeCells(r1, 1, r2, 1);
      const a = ws.getCell(r1, 1);
      a.value = b.nom; a.font = font(true);
      a.alignment = { horizontal: 'center', vertical: 'middle', textRotation: 90 };
      for (let k = r1; k <= r2; k++) {
        ws.getCell(k, 1).border = { left: med, right: med, top: k === r1 ? med : undefined, bottom: k === r2 ? med : undefined };
      }
      for (let k = 0; k < b.lignes; k++, r++) {
        const grise = r % 2 === 1;
        const ch = b.chantiers[k];
        const cb = ws.getCell(r, 2);
        cb.value = ch ? ch[0] : null; cb.font = font(true); cb.alignment = { ...centre, wrapText: false }; cb.border = cadre;
        for (let c = 2; c <= cM; c++) {
          const x = ws.getCell(r, c);
          if (c >= C0) { x.border = cadre; x.font = font(false); x.alignment = centre; }
          const ferie = c >= C0 && c <= CL && feries.has(iso(jours[c - C0]));
          if (ferie) x.fill = fill(GRIS_FERIE); else if (grise) x.fill = fill(GRIS);
        }
        if (ch) {
          for (const p of ch[1]) {
            const c = colJour.get(p.date);
            if (!c) continue;
            const x = ws.getCell(r, c);
            x.value = p.type;
            if (p.commentaire && p.commentaire.trim()) {
              x.note = { texts: [{ text: p.commentaire.trim() }] };
            }
          }
        }
        const plage = `$${L(C0)}${r}:$${L(CL)}${r}`;
        ws.getCell(r, cP).value = { formula: `COUNTIF(${plage},"P")+COUNTIF(${plage},"P/2")/2` };
        ws.getCell(r, cD).value = { formula: `COUNTIF(${plage},"D")+COUNTIF(${plage},"D/2")/2` };
        ws.getCell(r, cM).value = { formula: `${L(cP)}${r}*${refP}+${L(cD)}${r}*${refD}` };
        ws.getCell(r, cP).numFmt = '0.00'; ws.getCell(r, cD).numFmt = '0.00'; ws.getCell(r, cM).numFmt = '#,##0.00';
        for (const c of [cP, cD, cM]) ws.getCell(r, c).alignment = { horizontal: 'right', vertical: 'middle' };
      }
    }

    // Ligne Total
    ws.mergeCells(rTot, 1, rTot, 2);
    const t = ws.getCell(rTot, 1);
    t.value = 'Total Jours'; t.font = font(true); t.alignment = { horizontal: 'center' }; t.border = cadre;
    ws.getCell(rTot, 2).border = cadre;
    for (let c = C0; c <= CL; c++) {
      const col = `${L(c)}4:${L(c)}${fin}`;
      const x = ws.getCell(rTot, c);
      x.value = { formula: `COUNTIF(${col},"P")+COUNTIF(${col},"D")+(COUNTIF(${col},"P/2")+COUNTIF(${col},"D/2"))/2` };
      x.font = font(false); x.alignment = { horizontal: 'center' }; x.border = cadre;
      if (feries.has(iso(jours[c - C0]))) x.fill = fill(GRIS_FERIE);
    }
    for (const [c, f] of [[cP, '0.00'], [cD, '0.00'], [cM, '#,##0.00']]) {
      const x = ws.getCell(rTot, c);
      x.value = { formula: `SUM(${L(c)}4:${L(c)}${fin})` };
      x.numFmt = f; x.font = font(false); x.alignment = { horizontal: 'right' }; x.border = cadre;
    }

    // Mise en forme conditionnelle P (vert) / D (orange)
    const zone = `${L(C0)}4:${L(CL)}${fin}`;
    const regle = (val, couleur, prio) => ({
      type: 'expression', priority: prio,
      formulae: [`${L(C0)}4="${val}"`],
      style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: couleur } } },
    });
    ws.addConditionalFormatting({
      ref: zone,
      rules: [regle('P', VERT, 1), regle('D', ORANGE, 2), regle('P/2', VERT, 3), regle('D/2', ORANGE, 4)],
    });

    return ws;
  }

  /** Classeur d'un seul mois */
  function classeurMois(ExcelJS, year, month, pointages, reglages) {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Pointage chantiers';
    ajouterFeuilleMois(wb, year, month, pointages, reglages);
    return wb;
  }

  /** Classeur annuel : une feuille par mois pointé (comme Repartition_chantiers_<année>.xlsx) */
  function classeurAnnee(ExcelJS, year, pointages, reglages) {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Pointage chantiers';
    const mois = [...new Set(pointages.filter((p) => p.date && p.date.startsWith(`${year}-`))
      .map((p) => Number(p.date.slice(5, 7)) - 1))].sort((a, b) => a - b);
    if (!mois.length) mois.push(new Date().getMonth());
    for (const m of mois) ajouterFeuilleMois(wb, year, m, pointages, reglages);
    return wb;
  }

  const api = { MOIS, classeurMois, classeurAnnee, libelleChantier, joursFeries };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ExportPointage = api;
})(typeof self !== 'undefined' ? self : this);
