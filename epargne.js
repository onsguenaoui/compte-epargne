class CompteEpargne {
  constructor() { this.reset(); }
  reset() {
    this.capital = 0;       // somme déposée, base de calcul des intérêts simples
    this.interets = 0;      // intérêts versés et disponibles
    this.historique = [];   // toutes les opérations
    this.periodes = [];     // intérêts générés par période
  }
  get solde() { return this.capital + this.interets; }
  _log(type, montant) {
    this.historique.push({ type, montant, date: new Date().toLocaleString("fr-FR"), solde: this.solde });
  }
  deposer(m) {
    if (!(m > 0)) throw new Error("Saisissez un montant positif.");
    this.capital += m;
    this._log("depot", m);
  }
  retirer(m) {
    if (!(m > 0)) throw new Error("Saisissez un montant positif.");
    if (m > this.solde + 1e-9) throw new Error("Solde insuffisant.");
    const surInterets = Math.min(m, this.interets);
    this.interets -= surInterets;
    this.capital -= (m - surInterets);
    if (this.capital < 1e-9) this.capital = Math.max(0, this.capital);
    this._log("retrait", m);
  }
  // Intérêt simple : I = C × t × (n / 12)
  calculerInterets(taux, mois) { return this.capital * (taux / 100) * (mois / 12); }
  verserInterets(taux, mois) {
    if (!(taux >= 0) || !(mois > 0)) throw new Error("Taux ou durée invalide.");
    if (this.capital <= 0) throw new Error("Aucun capital déposé.");
    const i = this.calculerInterets(taux, mois);
    this.periodes.push({ n: this.periodes.length + 1, capital: this.capital, taux, mois, interet: i });
    this.interets += i;
    this._log("interet", i);
    return i;
  }
}

const compte = new CompteEpargne();
const $ = id => document.getElementById(id);
const eur = n => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const LABELS = { depot: "Dépôt", retrait: "Retrait", interet: "Intérêts" };
let filtre = "tous";

function msg(id, texte, ok) { const e = $(id); e.textContent = texte; e.className = "msg " + (ok ? "s" : "e"); }
function lire(id) { return parseFloat($(id).value); }

function td(txt, cls) { const c = document.createElement("td"); c.textContent = txt; if (cls) c.className = cls; return c; }
function tableau(entetes, lignes) {
  const t = document.createElement("table");
  const h = t.createTHead().insertRow();
  entetes.forEach(([e, r]) => { const th = document.createElement("th"); th.textContent = e; if (r) th.className = "r"; h.appendChild(th); });
  const b = t.createTBody();
  lignes.forEach(l => { const tr = b.insertRow(); l.forEach(c => tr.appendChild(c)); });
  return t;
}

function afficher() {
  $("solde").textContent = eur(compte.solde);
  $("capital").textContent = eur(compte.capital);
  $("interets").textContent = eur(compte.interets);

  const t = lire("taux"), d = lire("duree");
  $("apercu").textContent = (t >= 0 && d > 0)
    ? "Aperçu : " + eur(compte.calculerInterets(t, d)) + " sur " + eur(compte.capital) + " pendant " + d + " mois."
    : "";

  const p = $("periodes"); p.innerHTML = "";
  if (!compte.periodes.length) p.innerHTML = '<div class="empty">Aucune période d’intérêts pour le moment.</div>';
  else p.appendChild(tableau(
    [["Période"], ["Capital", 1], ["Taux", 1], ["Durée", 1], ["Intérêts", 1]],
    compte.periodes.map(x => [td("n° " + x.n), td(eur(x.capital), "r"), td(x.taux + " %", "r"), td(x.mois + " mois", "r"), td("+ " + eur(x.interet), "r")])
  ));

  const f = $("filtres"); f.innerHTML = "";
  [["tous", "Tout"], ["depot", "Dépôts"], ["retrait", "Retraits"], ["interet", "Intérêts"]].forEach(([k, l]) => {
    const b = document.createElement("button"); b.className = "ghost" + (filtre === k ? " on" : ""); b.textContent = l;
    b.onclick = () => { filtre = k; afficher(); }; f.appendChild(b);
  });

  const h = $("histo"); h.innerHTML = "";
  const ops = compte.historique.filter(o => filtre === "tous" || o.type === filtre).slice().reverse();
  if (!ops.length) h.innerHTML = '<div class="empty">Aucune opération.</div>';
  else h.appendChild(tableau(
    [["Date"], ["Type"], ["Montant", 1], ["Solde après", 1]],
    ops.map(o => {
      const tipe = document.createElement("td"); const s = document.createElement("span");
      s.className = "tag t-" + o.type; s.textContent = LABELS[o.type]; tipe.appendChild(s);
      const signe = o.type === "retrait" ? "− " : "+ ";
      return [td(o.date), tipe, td(signe + eur(o.montant), "r"), td(eur(o.solde), "r")];
    })
  ));
  try { localStorage.setItem("epargne", JSON.stringify(compte)); } catch (e) {}
}

function agir(fn, idMsg, ok) {
  try { const r = fn(); msg(idMsg, typeof ok === "function" ? ok(r) : ok, true); }
  catch (e) { msg(idMsg, e.message, false); }
  afficher();
}

$("bDep").onclick = () => agir(() => { compte.deposer(lire("dep")); $("dep").value = ""; }, "mDep", "Dépôt effectué ✔");
$("bRet").onclick = () => agir(() => { compte.retirer(lire("ret")); $("ret").value = ""; }, "mRet", "Retrait effectué ✔");
$("bTout").onclick = () => agir(() => compte.retirer(compte.solde), "mRet", "Compte vidé ✔");
$("bInt").onclick = () => agir(() => compte.verserInterets(lire("taux"), lire("duree")), "mInt", i => eur(i) + " d’intérêts versés ✔");
$("bReset").onclick = () => { compte.reset(); ["mDep", "mRet", "mInt"].forEach(i => msg(i, "", true)); afficher(); };
["taux", "duree"].forEach(i => $(i).addEventListener("input", afficher));

try {
  const s = JSON.parse(localStorage.getItem("epargne") || "null");
  if (s) Object.assign(compte, s);
} catch (e) {}
afficher();