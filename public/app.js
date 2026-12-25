const $ = (s) => document.querySelector(s),
  app = $("#app");
let games = demo,
  config = { configured: false },
  session = null,
  wish = JSON.parse(localStorage.getItem("reach-wishlist") || "[]"),
  filter = "All",
  query = "",
  sort = "featured",
  news = [
    {
      title: "Reach Games Announces Stormridge – Launch Date & New Trailer",
      date: "Dec 21, 2026",
      body: "Sample announcement. Stormridge is a tactical shooter concept. A launch date and official trailer have yet to be confirmed.",
    },
    {
      title: "Welcome to Reach Games",
      body: "Reach Games is a home for original games and new worlds. Follow the studio as the catalog takes shape.",
    },
    {
      title: "The next chapter starts here",
      body: "Our storefront is getting ready for official releases, trailers and developer updates.",
    },
  ];
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const safeUrl = (s) => {
  try {
    let u = new URL(s, location.origin);
    return ["https:", "http:"].includes(u.protocol) ? esc(u.href) : "";
  } catch {
    return "";
  }
};
const money = (n) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n / 100,
  );
const auth = () =>
  session?.access_token
    ? { Authorization: "Bearer " + session.access_token }
    : {};
async function api(path, body, method) {
  const r = await fetch("/api/" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: { "Content-Type": "application/json", ...auth() },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let j;
  try {
    j = await r.json();
  } catch {
    throw Error("Connect the Vercel backend to enable this feature.");
  }
  if (!r.ok) throw Error(j.error || "Something went wrong");
  return j;
}
function toast(t) {
  $("#toast").textContent = t;
  $("#toast").classList.add("show");
  clearTimeout(window.tt);
  window.tt = setTimeout(() => $("#toast").classList.remove("show"), 3300);
}
function count() {
  $("#mode").textContent = games === demo ? "Demo catalog" : "PC games";
  $("#signin").textContent = session ? "Account" : "Sign in";
  $("#cartcount").textContent = games.filter((g) =>
    cart.includes(g.slug),
  ).length;
  $("#wishcount").textContent = wish.length;
}
function toggleWish(s) {
  wish = wish.includes(s) ? wish.filter((x) => x !== s) : [...wish, s];
  localStorage.setItem("reach-wishlist", JSON.stringify(wish));
  count();
  if (session && games !== demo)
    api("wishlist", { slug: s, saved: wish.includes(s) }).catch((e) =>
      toast(e.message),
    );
  render(false);
  toast(wish.includes(s) ? "Added to wishlist" : "Removed from wishlist");
}
function card(g) {
  return (
    '<article class="game"><a class="cover" href="#game/' +
    esc(g.slug) +
    '" style="' +
    cover(g) +
    '">' +
    (g.demo ? '<span class="demo">Demo listing</span>' : "") +
    '</a><button class="heart ' +
    (wish.includes(g.slug) ? "saved" : "") +
    '" data-wish="' +
    esc(g.slug) +
    '" aria-label="' +
    (wish.includes(g.slug) ? "Remove from" : "Add to") +
    ' wishlist">' +
    (wish.includes(g.slug) ? "♥" : "♡") +
    '</button><div class="game-body"><div class="meta">' +
    esc(g.genre) +
    ' · PC</div><a href="#game/' +
    esc(g.slug) +
    '"><h3>' +
    esc(g.title) +
    '</h3></a><div class="card-bottom"><span class="price">' +
    (g.status === "Available" ? money(g.price_cents) : "Coming soon") +
    '</span><a class="outline" href="#game/' +
    esc(g.slug) +
    '">View game</a></div></div></article>'
  );
}
function section(title, sub, action = "") {
  return (
    '<div class="section-title"><div><h2>' +
    title +
    "</h2><p>" +
    sub +
    "</p></div>" +
    action +
    "</div>"
  );
}
function newsCards() {
  return (
    '<div class="updates">' +
    news
      .map(
        (n) =>
          '<article class="update"><div class="label">Studio update' +
          (n.date ? " · " + esc(n.date) : "") +
          "</div><h3>" +
          esc(n.title) +
          "</h3><p>" +
          esc(n.body) +
          "</p></article>",
      )
      .join("") +
    "</div>"
  );
}
function store() {
  let list = games.filter(
    (g) =>
      (filter === "All" || g.genre === filter || g.status === filter) &&
      g.title.toLowerCase().includes(query.toLowerCase()),
  );
  if (sort === "price") list.sort((a, b) => a.price_cents - b.price_cents);
  if (sort === "name") list.sort((a, b) => a.title.localeCompare(b.title));
  return (
    '<section class="wrap"><div class="eyebrow">Reach Games store</div><h1 class="page-title">Find your next adventure.</h1><p class="subtle">Explore games, upcoming releases and studio concepts.</p><div class="toolbar"><input id="search" type="search" value="' +
    esc(query) +
    '" placeholder="Search games…" aria-label="Search games"><select id="sort" aria-label="Sort games" style="width:auto"><option value="featured">Featured</option><option value="price" ' +
    (sort === "price" ? "selected" : "") +
    '>Price: low to high</option><option value="name" ' +
    (sort === "name" ? "selected" : "") +
    '>Name</option></select></div><div class="tabs">' +
    ["All", "Available", "Coming soon", ...new Set(games.map((g) => g.genre))]
      .map(
        (t) =>
          '<button class="' +
          (filter === t ? "selected" : "") +
          '" data-filter="' +
          esc(t) +
          '">' +
          esc(t) +
          "</button>",
      )
      .join("") +
    '</div><div class="cards">' +
    list.map(card).join("") +
    "</div>" +
    (!list.length
      ? '<div class="empty">No games match your search.</div>'
      : "") +
    "</section>"
  );
}
function details(slug) {
  let g = games.find((x) => x.slug === slug);
  if (!g)
    return '<section class="wrap"><h1>Game not found</h1><a class="btn" href="#store">Back to games</a></section>';
  return (
    '<section class="wrap"><a class="meta" href="#store">All games</a><div class="detail" style="margin-top:22px"><div><div class="cover" style="' +
    cover(g) +
    '">' +
    (g.demo ? '<span class="demo">Illustrative concept</span>' : "") +
    '</div><div class="panel" style="margin-top:18px"><h2>Trailers & media</h2><button class="outline" data-trailer="' +
    esc(g.slug) +
    '">▶ ' +
    (g.trailer_url ? "Watch trailer" : "Trailer information") +
    '</button></div></div><div><div class="eyebrow">' +
    esc(g.genre) +
    " · PC</div><h1>" +
    esc(g.title) +
    "</h1><p>" +
    esc(g.description) +
    "</p><h3>" +
    (g.status === "Available" ? money(g.price_cents) : "Coming soon") +
    "</h3>" +
    (g.demo
      ? '<div class="notice">Demo game listing. Artwork, pricing and release details are not official. No payment will be taken.</div>'
      : "") +
    '<div class="buttons"><button class="btn" data-buy="' +
    esc(slug) +
    '" ' +
    (g.demo || g.status !== "Available" ? "disabled" : "") +
    ">Buy game</button>" +
    (g.status === "Available"
      ? '<button class="outline" data-cart="' +
        esc(slug) +
        '">' +
        (cart.includes(slug) ? "Remove from cart" : "Add to cart") +
        "</button>"
      : "") +
    '<button class="outline" data-wish="' +
    esc(slug) +
    '">' +
    (wish.includes(slug) ? "♥ Wishlisted" : "♡ Add to wishlist") +
    '</button></div><div class="panel" style="margin-top:24px"><h3>Game details</h3><div class="list-row">Platform <strong>PC</strong></div><div class="list-row">Release <strong>' +
    esc(g.status) +
    '</strong></div><div class="list-row">Requirements <strong>' +
    esc(g.requirements || "To be announced") +
    "</strong></div></div></div></div></section>"
  );
}
function wishlist() {
  return (
    '<section class="wrap">' +
    section("Your wishlist", "Keep track of titles you are excited to play.") +
    (wish.length
      ? '<div class="cards">' +
        games
          .filter((g) => wish.includes(g.slug))
          .map(card)
          .join("") +
        "</div>"
      : '<div class="empty"><h2>No games saved yet</h2><p class="subtle">Explore the catalog and save your favorites.</p><a class="btn" href="#store">Browse games</a></div>') +
    "</section>"
  );
}
function account() {
  return (
    '<section class="wrap"><div class="eyebrow">Player hub</div><h1 class="page-title">' +
    (session ? "Your account" : "Welcome, player.") +
    '</h1><p class="subtle">Access your games, wishlist and downloads.</p>' +
    (!config.configured
      ? '<div class="notice">Preview mode: accounts, purchases and downloads require Supabase and Stripe configuration in the Vercel deployment. Wishlists work locally in this preview.</div>'
      : "") +
    (session
      ? '<div class="panel"><strong>' +
        esc(session.user?.email || "Signed in") +
        '</strong><div class="buttons"><a class="outline" href="#wishlist">Your wishlist</a><button class="outline" id="signout">Sign out</button></div><h2>Game library</h2><div id="library">Loading your games…</div></div>'
      : '<form class="panel form" id="login"><label for="email">Email</label><input id="email" type="email" required autocomplete="email"><label for="password">Password</label><input id="password" type="password" required minlength="8" autocomplete="current-password"><div class="buttons"><button class="btn" ' +
        (!config.configured ? "disabled" : "") +
        '>Sign in</button><button type="button" class="outline" id="signup" ' +
        (!config.configured ? "disabled" : "") +
        ">Create account</button></div></form>") +
    "</section>"
  );
}
function admin() {
  return (
    '<section class="wrap"><div class="eyebrow">Studio management</div><h1 class="page-title">Admin dashboard</h1><p class="subtle">Manage your catalog, releases and studio updates.</p>' +
    (!session
      ? '<div class="panel"><h3>Administrator access required</h3><p class="subtle">Sign in using an account assigned the administrator role in Supabase. No public admin access is provided.</p><a class="btn" href="#account">Sign in</a></div>'
      : '<div id="adminbody" class="panel">Verifying administrator access…</div>') +
    "</section>"
  );
}
function community() {
  return (
    '<section class="wrap"><div class="eyebrow">The Reach community</div><h1 class="page-title">Find your people.</h1><p class="subtle">Follow the studio, meet other players and share what you want to see next.</p><div class="cards">' +
    ["Discord", "YouTube", "Social media"]
      .map(
        (n) =>
          '<div class="panel"><h2>' +
          n +
          '</h2><p class="subtle">Official ' +
          n +
          ' link coming soon.</p><button class="outline" disabled>Link not configured</button></div>',
      )
      .join("") +
    "</div></section>"
  );
}
function modal(t) {
  $("#modalcontent").innerHTML = t;
  $("#modal").showModal();
}
async function loadLibrary() {
  try {
    let d = await api("library");
    $("#library").innerHTML = d.games.length
      ? d.games
          .map(
            (g) =>
              '<div class="list-row"><strong>' +
              esc(g.title) +
              '</strong><button class="btn" data-download="' +
              esc(g.slug) +
              '">Download</button></div>',
          )
          .join("")
      : '<p class="subtle">You have no purchased games yet.</p>';
  } catch (e) {
    if ($("#library")) $("#library").textContent = e.message;
  }
}
async function loadAdmin() {
  try {
    let d = await api("admin");
    if (!$("#adminbody")) return;
    $("#adminbody").innerHTML =
      '<div class="admin-grid"><div><h2>Game catalog</h2><div id="adminlist">' +
      d.games
        .map(
          (g) =>
            '<div class="list-row"><div><strong>' +
            esc(g.title) +
            '</strong><span class="meta">' +
            esc(g.status) +
            '</span></div><button class="outline" data-edit="' +
            esc(g.slug) +
            '">Edit</button></div>',
        )
        .join("") +
      "</div><h2>Orders</h2><p>" +
      d.orders +
      ' paid orders</p></div><form id="gameform" class="form"><h2>Add or update game</h2>' +
      [
        ["slug", "Slug"],
        ["title", "Title"],
        ["genre", "Genre"],
        ["price_cents", "Price (cents)"],
        ["cover", "Image URL"],
        ["trailer_url", "Trailer video URL"],
        ["download_path", "Private storage filename"],
        ["requirements", "System requirements"],
      ]
        .map(
          ([k, v]) =>
            "<label>" +
            v +
            '</label><input name="' +
            k +
            '" ' +
            (["slug", "title", "genre", "price_cents"].includes(k)
              ? "required"
              : "") +
            " " +
            (k === "price_cents" ? 'type="number" min="0"' : "") +
            ">",
        )
        .join("") +
      '<label>Status</label><select name="status"><option>Coming soon</option><option>Available</option></select><label>Description</label><textarea name="description" required></textarea><button class="btn" style="margin-top:15px">Save game</button></form></div><form id="newsform" class="form"><h2>Publish news</h2><label>Title</label><input name="title" required><label>Update</label><textarea name="body" required></textarea><button class="btn" style="margin-top:15px">Publish update</button></form>';
    window.adminGames = d.games;
  } catch (e) {
    if ($("#adminbody")) $("#adminbody").textContent = e.message;
  }
}
function render(scroll = true) {
  let [page, slug] = (location.hash.slice(1) || "home").split("/");
  app.innerHTML = (
    {
      home,
      games: store,
      cart: basket,
      support,
      store,
      wishlist,
      account,
      admin,
      community,
      news: () =>
        '<section class="wrap">' +
        section("Studio news", "The latest from Reach Games.") +
        newsCards() +
        "</section>",
      game: () => details(slug),
    }[page] || home
  )();
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("active", a.hash === "#" + page));
  $("#navlinks").classList.remove("open");
  if (scroll) window.scrollTo(0, 0);
  if (page === "account" && session) loadLibrary();
  if (page === "admin" && session) loadAdmin();
  count();
}
async function login(signup) {
  try {
    let d = await api("auth", {
      email: $("#email").value,
      password: $("#password").value,
      signup,
    });
    if (!d.session) {
      toast(d.message || "Check your email to verify your account.");
      return;
    }
    session = d.session;
    sessionStorage.setItem("reach-session", JSON.stringify(session));
    let w = await api("wishlist");
    wish = [...new Set([...wish, ...w.slugs])];
    localStorage.setItem("reach-wishlist", JSON.stringify(wish));
    for (const slug of wish) await api("wishlist", { slug, saved: true });
    render();
    toast("Signed in");
  } catch (e) {
    toast(e.message);
  }
}
document.addEventListener("click", async (e) => {
  let b = e.target.closest("button");
  if (!b) return;
  let d = b.dataset;
  if ("wish" in d) toggleWish(d.wish);
  if ("filter" in d) {
    filter = d.filter;
    render(false);
  }
  if ("trailer" in d) {
    let g = games.find((x) => x.slug === d.trailer);
    modal(
      "<h2>" +
        esc(g.title) +
        " trailer</h2>" +
        (g.trailer_url
          ? '<video controls autoplay style="width:100%" src="' +
            safeUrl(g.trailer_url) +
            '"></video>'
          : '<div class="trailer"><strong>Trailer coming soon</strong><p class="subtle">No official trailer has been uploaded.</p></div>'),
    );
  }
  if ("buy" in d) {
    if (!session) {
      location.hash = "account";
      toast("Sign in before purchasing.");
      return;
    }
    try {
      let j = await api("checkout", { slug: d.buy });
      location.assign(j.url);
    } catch (e) {
      toast(e.message);
    }
  }
  if ("download" in d) {
    try {
      let j = await api("download", { slug: d.download });
      location.assign(j.url);
    } catch (e) {
      toast(e.message);
    }
  }
  if ("edit" in d) {
    let g = window.adminGames.find((x) => x.slug === d.edit);
    for (let [k, v] of Object.entries(g)) {
      let i = $("#gameform").elements.namedItem(k);
      if (i) i.value = v ?? "";
    }
  }
  if (b.id === "menu") $("#navlinks").classList.toggle("open");
  if (b.classList.contains("close")) $("#modal").close();
  if (b.id === "signup") {
    if ($("#login").reportValidity()) login(true);
  }
  if (b.id === "signout") {
    session = null;
    sessionStorage.removeItem("reach-session");
    render();
    toast("Signed out");
  }
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (e.target.id === "login") login(false);
  if (e.target.id === "gameform" || e.target.id === "newsform") {
    let data = Object.fromEntries(new FormData(e.target));
    try {
      await api("admin", {
        type: e.target.id === "gameform" ? "game" : "news",
        ...data,
      });
      toast("Saved");
      await init();
      render(false);
    } catch (err) {
      toast(err.message);
    }
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "search") {
    query = e.target.value;
    const pos = e.target.selectionStart;
    render(false);
    $("#search").focus();
    $("#search").setSelectionRange(pos, pos);
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "sort") {
    sort = e.target.value;
    render(false);
  }
});
window.addEventListener("hashchange", () => {
  query = "";
  filter = "All";
  render();
  if (location.hash === "#store" && document.activeElement.id === "lookup")
    $("#search").focus();
});
async function init() {
  try {
    let d = await api("catalog");
    config = d.config;
    if (d.games.length) games = d.games;
    if (d.news.length) news = d.news;
    session = JSON.parse(sessionStorage.getItem("reach-session") || "null");
  } catch {}
  render(false);
}
render();
init();
$("#modal").addEventListener("close", () =>
  $("#modalcontent").replaceChildren(),
);
