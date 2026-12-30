// Central settings. Flip flags and set apiBase when the site becomes dynamic.
window.GS_CONFIG = {
  siteName: "गुरुङ समाज जापान",
  shortName: "गुसजा",
  email: "gurungsamajjapan24@gmail.com",
  phone: "+81 70 1454 3878",
  address: "Minami-mizumoto 3-3-10, Katsushika-ku, Tokyo 125-0035, Japan",
  social: { facebook: "https://www.facebook.com/profile.php?id=61558388967029", instagram: "#", youtube: "#" },
  currency: "JPY",
  locale: "ne-NP",

  features: {
    reservations: false,   // event booking buttons
    payments: false,       // online card payment (Stripe etc.)
    memberLogin: true      // login link in the menu
  },
  apiBase: "",             // e.g. "https://api.example.jp/v1" ("" = static mode)
  membershipApiBase: "https://gurungsamajjapan.com",   // PHP API on Hostinger (api/membership/*)
  formEndpoint: ""         // e.g. Formspree URL; empty = mailto fallback
};
