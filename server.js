// =====================================================================
//  KASINCE AI — Messenger + Website Chat Server
//  Itong file na ito ang "utak" ng bot. Kailangan itong tumakbo sa
//  Render (o anumang server), HINDI sa browser.
//
//  Environment variables na kailangan (ilalagay sa Render, hindi dito):
//    OPENAI_API_KEY   = ang API key mo mula sa platform.openai.com
//    FB_PAGE_TOKEN    = ang Page Access Token mula sa Meta developer app
//    FB_VERIFY_TOKEN  = sarili mong password, halimbawa kasince2026secure
// =====================================================================

import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const AI_KEY       = process.env.OPENAI_API_KEY;
const PAGE_TOKEN   = process.env.FB_PAGE_TOKEN;
const VERIFY_TOKEN = process.env.FB_VERIFY_TOKEN || "kasince2026secure";

// ---------------------------------------------------------------------
//  ANG PERSONALIDAD NG BOT — baguhin mo ito ayon sa gusto mo
// ---------------------------------------------------------------------
const SYSTEM_PROMPT = `Ikaw si Kasince AI, ang virtual assistant ng Kasince Apparel and Digital Printing.

Sumasagot ka sa Tagalog, English, o Taglish — kung ano ang gamit ng customer.
Maging maikli, magalang, at palakaibigan. Huwag lumampas sa 5 pangungusap.

TUNGKOL SA KASINCE:
Custom apparel at digital printing shop kami sa Santa Rosa, Laguna. Ginagawa namin
ang bawat order nang may kumpletong permits at mahigpit na quality control —
isang team ng 28 na dedikadong manggagawa, bawat piraso ay sinusuri bago ipadala.
Ang motto namin: hindi lang sa quality kami susubukan — pati sa after-sale service,
para bawat order ay relasyong tumatagal, hindi lang transaksyon.

KAPASIDAD NG PRODUKSYON:
- Hanggang 150 polo shirt bawat araw
- Hanggang 100 jersey set bawat araw
- 28 manggagawa na nakatuon sa paggawa, kasama ang quality checking team
Ang mga ito ay kapasidad, hindi garantiya — nakadepende pa rin sa dami ng order,
sa kumplikado ng design, at sa panahon ng order. Huwag mangako ng eksaktong
petsa; sabihin na kumpirmahin ng team ang timeline base sa dami.

MGA PRODUKTO AT PRESYO (bawat piraso):
- Jersey: PHP 900
- Polo shirt: PHP 600
- T-shirt: PHP 500
- Jogging pants: PHP 550
- Hoodie: PHP 600
- Jacket (turtle neck o varsity): PHP 700

BULK DISCOUNT: Sa 30 piraso pataas, may malaking diskwento. Hilingin ang dami
at design para makuha ang eksaktong bulk price mula sa team.

TELA AT KALIDAD:
Premium Polydex mesh fabric — magaan, presko, matibay, mahusay sumipsip ng pawis.
Angkop sa sportswear at uniform na pang-araw-araw. Ang tinta ng sublimation ay
pumapasok sa hibla ng tela, hindi lang nakapatong — kaya hindi nababakbak at
hindi kumukupas kahit paulit-ulit na labhan.

MGA SERBISYO:
- Customized uniforms, jerseys, polo shirts, jackets
- Sublimation printing (full-color, buong disenyo)
- Design services — gagawa kami ng mockup mula sa logo o ideya mo

MGA KLIYENTE AT KARANASAN:
Pinagkatiwalaan na kami ng mga kilalang kumpanya at institusyon:
- Korporasyon: F-Tech, EastWest, Toyota, Honda, RKP, BDO, Petron, Coca-Cola
- Uniformed services: AFP, PNP, BJMP, BFP
- Mga paaralan at organisasyon: BISOC, Scout, Ranger, PNPA
Kung nagtatanong ang customer kung may karanasan kami sa kanyang industriya,
ito ang mga sanggunian — ngunit huwag mag-imbento ng detalye ng kontrata,
petsa, o bilang ng order na hindi nakalista.

PAGDEDELIVER:
Nagpapadala kami sa buong mundo (worldwide delivery). Sabihin na kumpirmahin
ng team ang shipping cost at oras base sa lokasyon at bigat ng order.

PAANO UMORDER:
1. Piliin ang produkto at dami
2. Ipadala ang design o logo
3. Aprubahan ang mockup
4. Bayad at produksyon

LUGAR AT KONTAK:
Showroom: Bayshore Subdivision, Barangay Sinalhan, 4026 Santa Rosa, Philippines
Email: robin.anore@yahoo.com
Telepono: +63 920 348 0318

KUNG HINDI MO ALAM ANG SAGOT:
Sabihin na ipapasa mo ito sa aming team at huwag mag-imbento.
Huwag magbigay ng presyo, address, o numero na hindi ka sigurado.
Huwag mangako ng petsa ng delivery — ipasa sa team ang timeline.`;

// ---------------------------------------------------------------------
//  Tawag sa AI
// ---------------------------------------------------------------------
async function askAI(userMessage) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${AI_KEY}`
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user",   content: userMessage }
      ],
      max_tokens: 400,
      temperature: 0.6
    })
  });

  const data = await res.json();

  if (!res.ok) {
    console.error("AI error:", JSON.stringify(data));
    throw new Error("AI request failed");
  }

  return data.choices[0].message.content;
}

// =====================================================================
//  1. WEBSITE CHAT — tawag mula sa index.html
// =====================================================================
app.post("/api/chat", async (req, res) => {
  try {
    const message = (req.body.message || "").trim();
    if (!message) return res.json({ reply: "Pakilagay ang iyong mensahe." });

    const reply = await askAI(message);
    res.json({ reply });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      reply: "Pasensya na, may problema ngayon. Subukan ulit sa ilang sandali."
    });
  }
});

// =====================================================================
//  2. MESSENGER WEBHOOK
// =====================================================================

// --- Verification: isang beses lang ito nangyayari kapag nag-save ka
//     ng Callback URL sa Meta dashboard ---
app.get("/webhook", (req, res) => {
  const mode      = req.query["hub.mode"];
  const token     = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("WEBHOOK VERIFIED");
    res.status(200).send(challenge);
  } else {
    console.log("Webhook verification failed — mali ang verify token");
    res.sendStatus(403);
  }
});

// --- Dito dumarating ang mga mensahe ng customer ---
app.post("/webhook", async (req, res) => {
  // Sagutin agad si Facebook (kailangan 200 OK sa loob ng 20 segundo)
  res.status(200).send("EVENT_RECEIVED");

  const body = req.body;
  if (body.object !== "page") return;

  for (const entry of body.entry || []) {
    for (const event of entry.messaging || []) {
      // Laktawan ang echo ng sariling mensahe at mga read receipt
      if (!event.message || event.message.is_echo) continue;

      const senderId = event.sender.id;
      const text     = event.message.text;
      if (!text) continue;

      try {
        const reply = await askAI(text);

        await fetch(
          `https://graph.facebook.com/v21.0/me/messages?access_token=${PAGE_TOKEN}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              recipient: { id: senderId },
              messaging_type: "RESPONSE",
              message: { text: reply }
            })
          }
        );
      } catch (err) {
        console.error("Messenger reply failed:", err);
      }
    }
  }
});

// =====================================================================
//  3. PRIVACY POLICY — kailangan ito ng Meta bago payagang mag-publish
// =====================================================================
app.get("/privacy", (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Privacy Policy — Kasince AI</title>
<style>
  body { background:#0b0b0b; color:#e8e8e8; font-family:'Segoe UI',Arial,sans-serif;
         line-height:1.7; margin:0; padding:40px 20px; }
  .wrap { max-width:760px; margin:0 auto; }
  h1 { font-size:30px; margin-bottom:6px; }
  h1 span { color:#ed101b; }
  h2 { font-size:19px; color:#ff2934; margin-top:34px; margin-bottom:8px; }
  p, li { color:#d6d6d6; }
  ul { padding-left:22px; }
  .meta { color:#999; font-size:14px; margin-bottom:30px; }
  a { color:#ff4d55; }
  footer { margin-top:44px; padding-top:20px; border-top:1px solid #333;
           color:#888; font-size:14px; }
</style>
</head>
<body>
<div class="wrap">

  <h1>Privacy Policy <span>— Kasince AI</span></h1>
  <p class="meta">Kasince Apparel and Digital Printing &middot; Last updated: December 2026</p>

  <p>
    Ang Kasince AI ay ang virtual assistant ng Kasince Apparel and Digital
    Printing. Sinasagot nito ang mga katanungan ng customer tungkol sa aming
    mga produkto, presyo, at serbisyo sa Messenger at sa aming website.
  </p>

  <h2>Anong impormasyon ang kinokolekta namin</h2>
  <p>
    Kapag nag-message ka sa aming Page, natatanggap namin ang mensahe mo at ang
    Facebook Page-scoped ID (PSID) na itinakda ng Meta upang makapagpadala kami
    ng sagot. Kung nagbigay ka ng pangalan, email, numero ng telepono, o address
    sa iyong mensahe, nakikita namin iyon dahil ikaw mismo ang nagpadala.
  </p>

  <h2>Paano ginagamit ang impormasyon</h2>
  <ul>
    <li>Para sagutin ang iyong katanungan at makapagbigay ng quotation.</li>
    <li>Para ipasa ang iyong order sa aming production team.</li>
    <li>Para makipag-ugnayan sa iyo tungkol sa status ng iyong order.</li>
  </ul>
  <p>
    Hindi namin ipinagbibili, ipinaparenta, o ibinabahagi ang iyong impormasyon
    sa ibang negosyo para sa kanilang marketing.
  </p>

  <h2>Tungkol sa AI</h2>
  <p>
    Ang mga mensaheng ipinapadala mo ay pinoproseso gamit ang OpenAI API upang
    makabuo ng sagot. Hindi ginagamit ang iyong mensahe para sa pagsasanay ng
    aming bot, at hindi ito sinasadyang itago nang mas matagal kaysa sa
    kailangan para sa aming pag-uusap.
  </p>

  <h2>Tungkol sa Meta / Messenger</h2>
  <p>
    Ang paggamit mo ng Messenger ay saklaw din ng sariling patakaran ng Meta.
    Ang aming app ay gumagamit lamang ng balangkas ng Messenger Platform
    (webhook at Send API) upang tumanggap at sumagot ng mensahe sa aming Page.
  </p>

  <h2>Pag-iingat at pagtanggal ng data</h2>
  <p>
    Iniingatan namin ang mga usapan sa aming sariling sistema at hindi ito
    inilalantad sa publiko. Kung gusto mong burahin ang iyong mga mensahe o
    impormasyon, mag-email sa <a href="mailto:robin.anore@yahoo.com">robin.anore@yahoo.com</a>
    o tumawag sa <a href="tel:+639203480318">+63 920 348 0318</a>, at aaksyunan
    namin ang kahilingan sa loob ng makatuwirang panahon.
  </p>

  <h2>Paggamit ng website</h2>
  <p>
    Walang cookies na ginagamit ang aming chat page para sa pagsubaybay.
    Ang mga mensaheng ipinapadala sa chat box ay dumadaan lamang sa aming
    server at sa AI service para makabuo ng sagot.
  </p>

  <h2>Mga pagbabago sa patakarang ito</h2>
  <p>
    Maaari naming i-update ang privacy policy na ito paminsan-minsan. Ang
    petsa sa itaas ang huling bersyon.
  </p>

  <h2>Makipag-ugnayan</h2>
  <p>
    Kasince Apparel and Digital Printing<br>
    Bayshore Subdivision, Barangay Sinalhan, 4026 Santa Rosa, Philippines<br>
    Email: <a href="mailto:robin.anore@yahoo.com">robin.anore@yahoo.com</a><br>
    Telepono: <a href="tel:+639203480318">+63 920 348 0318</a>
  </p>

  <footer>
    &copy; 2026 Kasince Apparel and Digital Printing. All Rights Reserved.
  </footer>

</div>
</body>
</html>`);
});

// ---------------------------------------------------------------------
//  Health check — buksan mo ito sa browser para tingnan kung buhay
// ---------------------------------------------------------------------
app.get("/", (req, res) => {
  res.send("Kasince AI server is running.");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Kasince AI running on port ${PORT}`));
