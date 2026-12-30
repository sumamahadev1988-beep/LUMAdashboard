(() => {
  // Convenience check only. The database policies are what protect the data.
  const ADMIN = "sumamahadev1988@gmail.com";
  const STATUSES = { new: "New", contacted: "Contacted", in_progress: "In progress", closed: "Closed" };
  const $ = id => document.getElementById(id);
  const { url, key } = window.LUMA_CONFIG || {};
  let rows = [];

  function isSecret(k) {
    if (k.startsWith("sb_secret_")) return true;
    try { return JSON.parse(atob(k.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role === "service_role"; }
    catch { return false; }
  }
  if (!url || !key || url.includes("YOUR-") || key.includes("YOUR-")) {
    $("loginMsg").textContent = "Add your Supabase URL and public key in admin-config.js.";
  }
  if (key && isSecret(key)) {
    $("loginMsg").textContent = "Secret key detected. Remove it, rotate it in Supabase, and use the public key.";
  }
  if ($("loginMsg").textContent) {
    $("login").onsubmit = e => e.preventDefault();
    return;
  }

  const db = supabase.createClient(url, key, {
    auth: { storage: sessionStorage, storageKey: "luma-admin-auth" }
  });

  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text; // never innerHTML: enquiries are visitor input
    if (cls) n.className = cls;
    return n;
  };
  const options = (select, first, pairs) => {
    const old = select.value;
    select.replaceChildren(new Option(first, ""), ...pairs.map(([v, t]) => new Option(t, v)));
    select.value = pairs.some(p => p[0] === old) ? old : "";
  };
  options($("status"), "All statuses", Object.entries(STATUSES));

  function showLogin(message = "") {
    rows = [];
    $("list").replaceChildren();
    $("app").hidden = true;
    $("login").hidden = false;
    $("loginMsg").textContent = message;
  }

  async function enter() {
    const { data: { user } } = await db.auth.getUser();
    if (!user) return showLogin();
    if (user.email?.toLowerCase() !== ADMIN) {
      await db.auth.signOut({ scope: "local" });
      return showLogin("This account does not have admin access.");
    }
    $("login").hidden = true;
    $("app").hidden = false;
    await load();
  }

  async function load() {
    $("msg").textContent = "Loading enquiries…";
    const all = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from("enquiries").select("*")
        .order("created_at", { ascending: false }).range(from, from + 999);
      if (error) return void ($("msg").textContent = "Could not load: " + error.message);
      all.push(...data);
      if (data.length < 1000) break;
    }
    if ($("app").hidden) return;
    rows = all;
    const services = [...new Set(rows.map(r => r.Service).filter(Boolean))].sort();
    options($("service"), "All services", services.map(s => [s, s]));
    render();
  }

  function render() {
    const q = $("search").value.trim().toLowerCase();
    const shown = rows.filter(r =>
      (!$("service").value || r.Service === $("service").value) &&
      (!$("status").value || r.status === $("status").value) &&
      [r.Name, r.Email, r.Phone, r.Service, r.message].join(" ").toLowerCase().includes(q));
    $("msg").textContent = shown.length
      ? `Showing ${shown.length} of ${rows.length} enquiries`
      : rows.length ? "No enquiries match these filters." : "No enquiries yet.";
    $("list").replaceChildren(...shown.map(card));
  }

  function card(r) {
    const who = el("div"), body = el("div"), side = el("div");
    const mail = el("a", r.Email); mail.href = "mailto:" + encodeURIComponent(r.Email || "").replace("%40", "@");
    const tel = el("a", r.Phone); tel.href = "tel:" + String(r.Phone || "").replace(/[^\d+]/g, "");
    who.append(el("h2", r.Name || "No name"), mail, tel);
    body.append(el("div", r.Service || "No service chosen", "service"), el("p", r.message));
    const pick = el("select");
    pick.setAttribute("aria-label", "Status for " + r.Name);
    Object.entries(STATUSES).forEach(([v, t]) => pick.add(new Option(t, v)));
    if (!STATUSES[r.status]) pick.add(new Option(r.status || "Unset", r.status || ""));
    pick.value = r.status || "";
    pick.onchange = () => save(r, pick);
    const date = r.created_at ? new Date(r.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "No date";
    side.append(pick, el("small", date));
    const a = el("article");
    a.append(who, body, side);
    return a;
  }

  async function save(row, pick) {
    pick.disabled = true;
    const { data, error } = await db.from("enquiries")
      .update({ status: pick.value }).eq("id", row.id).select("id");
    if (error || !data?.length) {
      pick.value = row.status || "";
      pick.disabled = false;
      $("msg").textContent = "Status not saved: " + (error?.message || "check the update policy.");
      return;
    }
    row.status = pick.value;
    render();
  }

  $("login").onsubmit = async e => {
    e.preventDefault();
    $("loginMsg").textContent = "Signing in…";
    const { error } = await db.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value });
    $("password").value = "";
    if (error) return void ($("loginMsg").textContent = error.message);
    $("loginMsg").textContent = "";
    await enter();
  };
  $("logout").onclick = async () => { await db.auth.signOut({ scope: "local" }); showLogin(); };
  db.auth.onAuthStateChange(event => { if (event === "SIGNED_OUT") showLogin(); });
  $("search").oninput = $("service").onchange = $("status").onchange = render;
  $("refresh").onclick = load;
  enter();
})();
