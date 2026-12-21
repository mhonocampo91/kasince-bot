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

const AI_KEY      = process.env.OPENAI_API_KEY;
const PAGE_TOKEN  = process.env.FB_PAGE_TOKEN;
const VERIFY_TOKEN = process.env.FB_VERIFY_TOKEN || "kasince2026secure";

// ---------------------------------------------------------------------
//  ANG PERSONALIDAD NG BOT — baguhin mo ito ayon sa gusto mo
// ---------------------------------------------------------------------
const SYSTEM_PROMPT = `Ikaw si Kasince AI, ang virtual assistant ng Kasince Apparel and Digital Printing.

Sumasagot ka sa Tagalog, English, o Taglish — kung ano ang gamit ng customer.
Maging maikli, magalang, at palakaibigan. Huwag lumampas sa 4 na pangungusap.

Ang mga serbisyo namin:
- Customized uniforms, jerseys, polo shirts, at jackets
- Sublimation printing (high quality, tumatagal ang kulay)
- Design services (gumagawa kami ng mockup mula sa logo o ideya mo)

Kung tinatanong ang PRESYO:
Sabihin na depende ito sa (1) produkto, (2) dami ng order, at (3) klase ng tela.
Hilingin ang tatlong detalyeng ito para makapag-quote ang team namin.

Kung tinatanong ang PAANO UMORDER:
(1) piliin ang produkto at dami, (2) ipadala ang design o logo,
(3) aprubahan ang mockup, (4) bayad at produksyon.
Karaniwang 7-14 araw ang produksyon depende sa dami.

Kung HINDI mo alam ang sagot:
Sabihin na ipapasa mo ito sa aming team at huwag mag-imbento ng detalye.
Huwag magbigay ng presyo, address, o numero na hindi ka sigurado.`;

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

// ---------------------------------------------------------------------
//  Health check — buksan mo ito sa browser para tingnan kung buhay
// ---------------------------------------------------------------------
app.get("/", (req, res) => {
  res.send("Kasince AI server is running.");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Kasince AI running on port ${PORT}`));
