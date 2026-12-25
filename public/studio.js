const demo = [
  [
    "emberfall",
    "Emberfall",
    "Survival",
    "Available",
    2499,
    81,
    340,
    "Trace a path through a wildfire, build shelters and lead survivors out of a burning valley.",
  ],
  [
    "stormridge",
    "Stormridge",
    "Tactical FPS",
    "Available",
    1999,
    436,
    355,
    "Lead a night extraction through a mountain stronghold as a storm cuts off air support.",
  ],
  [
    "neon-circuit",
    "Neon Circuit",
    "Racing",
    "Coming soon",
    1499,
    806,
    317,
    "Race the midnight circuit through rain-soaked streets and rooftop expressways.",
  ],
  [
    "the-last-reach",
    "The Last Reach",
    "Zombie survival",
    "In development",
    1999,
    1138,
    335,
    "Search the ruins for supplies and hold the last evacuation point until dawn.",
  ],
].map(([slug, title, genre, status, price_cents, x, width, description]) => ({
  slug,
  title,
  genre,
  status,
  price_cents,
  x,
  width,
  description,
  demo: true,
}));
let cart = JSON.parse(localStorage.getItem("reach-cart") || "[]");
function art(x, y, w, h) {
  return (
    "background-image:url(/reach.webp);background-size:" +
    153600 / w +
    "% " +
    86400 / h +
    "%;background-position:" +
    (100 * x) / (1536 - w) +
    "% " +
    (100 * y) / (864 - h) +
    "%;aspect-ratio:" +
    w +
    "/" +
    h
  );
}
function cover(g) {
  return g.width
    ? art(g.x, 464, g.width, 150)
    : "background-image:url(&quot;" + safeUrl(g.cover) + "&quot;)";
}
const benefits = [
  [103, 54, "Digital downloads", "Play instantly", "account"],
  [394, 55, "Cloud saves", "Your progress, anywhere", "support"],
  [684, 57, "Player accounts", "Library, wishlist & more", "account"],
  [965, 58, "Achievements", "Earn & showcase", "support"],
  [1212, 63, "Community hub", "Join the Reach community", "community"],
];
function home() {
  return `<div class="studio">
 <section class="panorama">
 <h1 aria-label="Reach Games — Play Bigger"></h1>
 <div class="pitch"><p>Immersive worlds. Original stories.<br>Next-gen experiences.</p>
 <div><a href="#games"><i style="${art(127, 354, 31, 24)}"></i>Browse games <span>→</span></a>
 <button data-trailer="${esc((games.find((g) => g.trailer_url) || games[0]).slug)}">▷ &nbsp; Watch trailer</button></div></div>
 </section>
 <section class="featured">
 <div class="strip"><h2>Featured games</h2><a href="#store">View all games &nbsp;⟶</a></div>
 <div class="tiles" style="--columns:${games === demo ? "340fr 355fr 317fr 335fr" : "repeat(" + Math.min(games.length, 4) + ",1fr)"}">
 ${games
   .slice(0, 4)
   .map(
     (g) =>
       `<a aria-label="${esc(g.title + " · " + g.genre + " · " + g.status)}" href="#game/${esc(g.slug)}" style="${cover(g)}">${g.width ? "" : "<strong>" + esc(g.title) + "</strong>"}</a>`,
   )
   .join("")}
 </div></section>
 <div class="benefits">${benefits.map(([x, w, title, caption, path]) => `<a href="#${path}"><i style="${art(x, 644, w, 53)}"></i><div>${title}<small>${caption}</small></div></a>`).join("")}</div>
 <section class="highlights">
 <a href="#news"><h2>Latest news</h2><div class="story"><i style="${art(65, 775, 181, 80)}"></i><div>${esc(news[0].title)}<small>News &nbsp; | &nbsp; ${esc(news[0].date || "Studio update")}</small></div></div></a>
 <a class="join" href="#community" aria-label="Join the community" style="${art(574, 736, 517, 117)}"></a>
 <form id="subscribe"><i style="${art(1146, 738, 38, 29)}"></i><b>Get updates</b><p>Be the first to know about new games,<br>updates, and exclusive content.</p>
 <div><input type="email" required maxlength="254" placeholder="Enter your email" aria-label="Email for updates"><button aria-label="Subscribe">→</button></div></form>
 </section></div>`;
}
function basket() {
  const list = games.filter((g) => cart.includes(g.slug));
  return `<section class="wrap">${section("Your cart", "Checkout is handled separately for each game.")}
 ${list.map((g) => `<div class="panel"><a href="#game/${esc(g.slug)}">${esc(g.title)} · ${money(g.price_cents)}</a><div class="buttons"><button class="outline" data-cart="${esc(g.slug)}">Remove</button>${g.demo ? "Demo listing · checkout disabled" : g.status === "Available" ? '<button class="btn" data-buy="' + esc(g.slug) + '">Checkout</button>' : "Unavailable"}</div></div>`).join("") || "<p>Your cart is empty.</p>"}
 <div class="buttons"><a class="btn" href="#store">Browse games</a><a class="outline" href="#wishlist">Wishlist</a></div></section>`;
}
function support() {
  return `<section class="wrap">${section("Player support", "Reach Games")}
 <div class="panel"><h3>Where are my downloads?</h3><p>Sign in with the account used at checkout. Once payment is confirmed, open your library and choose Download.</p><a class="btn" href="#account">Player account</a>
 <h3>Where are my saved games?</h3><a class="outline" href="#wishlist">Open wishlist</a>
 <h3>Cloud saves and achievements</h3><p>These are planned features and are currently unavailable. Keep a local backup of your saves.</p></div></section>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-cart]");
  if (b) {
    const s = b.dataset.cart;
    cart = cart.includes(s) ? cart.filter((x) => x !== s) : [...cart, s];
    localStorage.setItem("reach-cart", JSON.stringify(cart));
    render(false);
    toast(cart.includes(s) ? "Added to cart" : "Removed from cart");
  }
  if (e.target.closest("#lookup")) {
    query = "";
    filter = "All";
    location.hash = "store";
    render();
    $("#search").focus();
  }
  if (e.target.closest("nav a")) $("#navlinks").classList.remove("open");
});
document.addEventListener("submit", async (e) => {
  if (e.target.id !== "subscribe") return;
  e.preventDefault();
  if (!config.configured)
    return toast("Newsletter signup is unavailable in preview mode.");
  try {
    await api("subscribe", { email: e.target.querySelector("input").value });
    e.target.reset();
    toast("Thanks for subscribing!");
  } catch (err) {
    toast(err.message);
  }
});
