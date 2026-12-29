// Central settings. Flip flags and set apiBase when the site becomes dynamic.
window.GS_CONFIG = {
  siteName: "गुरुङ समाज जापान",
  shortName: "गुसजा",
  email: "gurungsamajjapan@gmail.com",
  phone: "+81 00 0000 0000",              // TODO
  address: "तपाईंको ठेगाना, प्रिफेक्चर, जापान", // TODO
  social: { facebook: "https://www.facebook.com/profile.php?id=61558388967029", instagram: "#", youtube: "#" },
  currency: "JPY",
  locale: "ne-NP",

  features: {
    reservations: false,   // event booking buttons
    payments: false,       // online card payment (Stripe etc.)
    memberLogin: false     // login link in header
  },
  apiBase: "",             // e.g. "https://api.example.jp/v1" ("" = static mode)
  formEndpoint: ""         // e.g. Formspree URL; empty = mailto fallback
};
